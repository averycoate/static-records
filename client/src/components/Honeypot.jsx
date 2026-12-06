// bots fill this in, people never see it
export default function Honeypot() {
  return (
    <label className="hp" aria-hidden="true">
      Leave this empty
      <input type="text" name="website" tabIndex={-1} autoComplete="off" />
    </label>
  );
}
