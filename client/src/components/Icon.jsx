import './Icon.css';

// The drawing of each icon, copied from the design (except chat). Add new icons here.
const DRAWINGS = {
  users: (
    <>
      <circle cx="9" cy="8" r="3.5" />
      <path d="M2.5 20c.4-3.6 3-5.5 6.5-5.5s6.1 1.9 6.5 5.5M16 4.8a3.5 3.5 0 0 1 0 6.4M18 14.8c2 .7 3.2 2.5 3.5 5.2" />
    </>
  ),
  chat: <path d="M4 5.5h16v11h-9L7 20v-3.5H4zM8 9.5h8M8 12.5h5" />,
  phone: (
    <path d="M6.5 3.5h3l1.5 4.5-2 1.5a12 12 0 0 0 5.5 5.5l1.5-2 4.5 1.5v3a2 2 0 0 1-2.2 2A16.5 16.5 0 0 1 4.5 5.7a2 2 0 0 1 2-2.2z" />
  ),
  search: (
    <>
      <circle cx="11" cy="11" r="6.5" />
      <path d="m16 16 4.5 4.5" />
    </>
  ),
  plus: <path d="M12 5.5v13M5.5 12h13" />,
  edit: (
    <path d="m4 20 .9-4.2L16 4.7a1.8 1.8 0 0 1 2.6 0l.7.7a1.8 1.8 0 0 1 0 2.6L8.2 19.1zM14 6.7l3.3 3.3" />
  ),
  trash: (
    <path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l.8 12.5h9.4L17.5 7M10 11v5M14 11v5" />
  ),
  logout: <path d="M10 4.5H5v15h5M9.5 12H20M16.5 8.5 20 12l-3.5 3.5" />,
  previous: <path d="M14.5 5.5 8 12l6.5 6.5" />,
  next: <path d="m9.5 5.5 6.5 6.5-6.5 6.5" />,
};

// isDirectional: the icon points to a side, so it is mirrored in Arabic.
// aria-hidden: screen readers skip it, so its button or link needs a text or an aria-label.
export function Icon({ name, isDirectional = false }) {
  return (
    <svg
      className={isDirectional ? 'icon icon--directional' : 'icon'}
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      {DRAWINGS[name]}
    </svg>
  );
}
