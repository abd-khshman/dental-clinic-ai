import './Emblem.css';

// The clinic's sign: a tooth with a smile.
// aria-hidden: only decoration, so screen readers skip it.
export function Emblem() {
  return (
    <svg className="emblem" viewBox="0 0 64 64" aria-hidden="true">
      {/* pathLength="1" lets the CSS treat the whole line as length 1, so it can be drawn slowly */}
      <path
        className="emblem__tooth"
        pathLength="1"
        d="M32 14.5C26 9 11 8.5 10.5 23c-.3 9 4.3 13 6 21 1.5 7 2 13.5 6.5 13.5 5.5 0 3-14.5 9-14.5s3.5 14.5 9 14.5c4.5 0 5-6.5 6.5-13.5 1.7-8 6.3-12 6-21C53 8.5 38 9 32 14.5z"
      />
      <path
        className="emblem__smile"
        pathLength="1"
        d="M21.5 25c4.5 7.5 16.5 7.5 21 0"
      />
    </svg>
  );
}
