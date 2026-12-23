import { z } from 'zod';

export const idSchema = z.coerce.number().int().positive(); // for :id in the URL
