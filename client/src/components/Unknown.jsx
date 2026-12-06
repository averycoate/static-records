export default function Unknown({ className = '', label }) {
  return (
    <div className={`unknown ${className}`} role="img" aria-label={label}>
      <span aria-hidden="true">?</span>
    </div>
  );
}
