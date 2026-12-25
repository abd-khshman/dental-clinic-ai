// The tools of the AI agent. The model can only ask for one of them, and runTool runs it here.

import { z } from 'zod';
import { searchDocuments } from '../documents.js';
import {
  getPatient,
  getPatientBalance,
  getPatientPayments,
  getPatientVisits,
  searchPatients,
} from '../patientData.js';
import { idSchema, paymentSchema, visitSchema } from '../validation.js';

// The same rule is written twice: parameters (JSON Schema) tells the model what to send,
// and schema (Zod) checks what it really sent, because the model can make mistakes.
const PATIENT_ID = {
  type: 'integer',
  description: 'The id from search_patients, not the file number',
};

const patientIdInput = {
  parameters: {
    type: 'object',
    properties: { patient_id: PATIENT_ID },
    required: ['patient_id'],
  },
  schema: z.object({ patient_id: idSchema }),
};

const PATIENT_NOT_FOUND = { error: 'Patient not found' };

// The result of the prepare tools. Nothing is saved: the user reviews the values in a form first.
// The name comes from the database, not from the model, so the user can notice a wrong patient.
// values is { visit } or { payment }.
async function prepareForPatient(patientId, values) {
  const patient = await getPatient(patientId);
  if (!patient) return PATIENT_NOT_FOUND;

  const { id, full_name, file_number } = patient;
  return { saved: false, patient: { id, full_name, file_number }, ...values };
}

// The model chooses a tool by its name and description, so the description says when to use it.
// run returns only the fields that the model needs, because its result is sent to the LLM.
export const tools = [
  {
    name: 'search_patients',
    description:
      'Finds patients by a part of their name, file number or phone. Use it first to get the id of a patient. ' +
      'Returns at most 24 patients, and total is the number of all the matches. ' +
      'If nothing is found, try again with only one part of the name. ' +
      'balance is in JOD: positive means the patient owes the clinic, negative means the clinic owes the patient.',
    parameters: {
      type: 'object',
      properties: {
        search: { type: 'string', description: 'A part of the name, file number or phone' },
      },
      required: ['search'],
    },
    schema: z.object({ search: z.string().trim().min(1).max(100) }),
    async run({ search }) {
      const { patients, total } = await searchPatients({ search, page: 1 });
      return {
        total,
        patients: patients.map((patient) => ({
          id: patient.id,
          file_number: patient.file_number,
          full_name: patient.full_name,
          phone: patient.phone,
          balance: patient.balance,
          last_visit_date: patient.last_visit_date,
          last_treatment: patient.last_treatment,
        })),
      };
    },
  },
  {
    name: 'get_patient',
    description: 'Returns the name, file number, phone and medical notes of one patient.',
    ...patientIdInput,
    async run({ patient_id }) {
      const patient = await getPatient(patient_id);
      if (!patient) return PATIENT_NOT_FOUND;

      const { id, file_number, full_name, phone, medical_notes } = patient;
      return { id, file_number, full_name, phone, medical_notes };
    },
  },
  {
    name: 'get_patient_balance',
    description:
      'Returns the balance of one patient in JOD, with the totals of visits, payments and refunds. ' +
      'A positive balance means the patient owes the clinic, negative means the clinic owes the patient.',
    ...patientIdInput,
    async run({ patient_id }) {
      return (await getPatientBalance(patient_id)) ?? PATIENT_NOT_FOUND;
    },
  },
  {
    name: 'get_patient_visits',
    description:
      'Returns all the visits of one patient, newest first: the date, the treatment and the cost in JOD.',
    ...patientIdInput,
    async run({ patient_id }) {
      const visits = await getPatientVisits(patient_id);
      if (!visits) return PATIENT_NOT_FOUND;

      return {
        visits: visits.map(({ visit_date, treatment, cost }) => ({ visit_date, treatment, cost })),
      };
    },
  },
  {
    name: 'get_patient_payments',
    description:
      'Returns all the payments and refunds of one patient, newest first: the type, amount in JOD, date and note. ' +
      'A refund is money that the clinic gave back to the patient.',
    ...patientIdInput,
    async run({ patient_id }) {
      const payments = await getPatientPayments(patient_id);
      if (!payments) return PATIENT_NOT_FOUND;

      return {
        payments: payments.map(({ type, amount, payment_date, note }) => ({
          type,
          amount,
          payment_date,
          note,
        })),
      };
    },
  },
  {
    name: 'search_documents',
    description:
      'Searches the documents of the clinic by meaning: working hours, appointments, prices, payment rules, ' +
      'instructions after a treatment, and staff procedures. It has nothing about a specific patient. ' +
      'Returns the 4 nearest sections, even when none of them has the answer.',
    parameters: {
      type: 'object',
      properties: {
        search: { type: 'string', description: 'What to look for, in Arabic, like the documents' },
      },
      required: ['search'],
    },
    schema: z.object({ search: z.string().trim().min(1).max(500) }),
    async run({ search }, { signal }) {
      const sections = await searchDocuments(search, { signal });
      // After reading Arabic sections, the model may forget the language of the question.
      return { sections, note: 'Answer in the language of the question' };
    },
  },
  {
    name: 'prepare_visit',
    description:
      'Prepares a new visit of one patient, for the user to review and save. It does not save anything.',
    parameters: {
      type: 'object',
      properties: {
        patient_id: PATIENT_ID,
        visit_date: { type: 'string', description: 'YYYY-MM-DD, today or earlier' },
        treatment: { type: 'string', description: 'What was done, in the words of the user' },
        cost: {
          type: 'string',
          description:
            'In JOD, as text with at most 3 decimals: "25.500". Only a cost that the user said or agreed to, ' +
            'never a price from search_documents that the user has not seen yet',
        },
      },
      required: ['patient_id', 'visit_date', 'treatment', 'cost'],
    },
    schema: visitSchema.extend({ patient_id: idSchema }), // the same rules as the API
    async run({ patient_id, visit_date, treatment, cost }) {
      return prepareForPatient(patient_id, { visit: { visit_date, treatment, cost } });
    },
  },
  {
    name: 'prepare_payment',
    description:
      'Prepares a new payment or refund of one patient, for the user to review and save. ' +
      'It does not save anything.',
    parameters: {
      type: 'object',
      properties: {
        patient_id: PATIENT_ID,
        type: {
          type: 'string',
          enum: ['payment', 'refund'],
          description: 'payment = the patient paid, refund = the clinic gave money back',
        },
        amount: {
          type: 'string',
          description: 'In JOD, more than 0, as text with at most 3 decimals: "25.500"',
        },
        payment_date: { type: 'string', description: 'YYYY-MM-DD, today or earlier' },
        note: { type: 'string', description: 'Only if the user gave a note' },
      },
      required: ['patient_id', 'type', 'amount', 'payment_date'],
    },
    schema: paymentSchema.extend({ patient_id: idSchema }),
    async run({ patient_id, type, amount, payment_date, note }) {
      return prepareForPatient(patient_id, {
        payment: { type, amount, payment_date, note: note || null }, // empty note = null
      });
    },
  },
];

// Runs the tool that the model asked for, and always returns an object to send back to it.
// A mistake of the model is returned as { error }, so it can try again or explain it to the user.
// Other errors, such as a database that is down, are thrown, because the model cannot fix them.
// signal: optional, an AbortSignal that can cancel a tool that sends a request to the internet
export async function runTool(name, args, { signal } = {}) {
  const tool = tools.find((tool) => tool.name === name);
  if (!tool) return { error: `Unknown tool "${name}"` };

  const input = tool.schema.safeParse(args);
  if (!input.success) {
    return { error: 'Invalid arguments', fields: z.flattenError(input.error).fieldErrors };
  }

  return tool.run(input.data, { signal });
}
