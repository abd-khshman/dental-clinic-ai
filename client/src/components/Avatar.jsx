import './Avatar.css';

// A tooth with the first letter of the name.
// aria-hidden: the full name is always written beside it.
export function Avatar({ name }) {
  return (
    <svg className="avatar" viewBox="0 0 64 64" aria-hidden="true">
      <path
        className="avatar__tooth"
        d="M10 60C8 49 4 36 5 23 6 9 15 3 23 5c4 1 6 4 9 4s5-3 9-4c8-2 17 4 18 18 1 13-3 26-5 37z"
      />
      <text className="avatar__letter" x="32" y="42">
        {name[0]}
      </text>
    </svg>
  );
}
