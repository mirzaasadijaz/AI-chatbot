// Animated gradient blobs + grid + film grain behind every page.
export default function Aurora() {
  return (
    <div className="aurora" aria-hidden>
      <div className="blob b1" /><div className="blob b2" /><div className="blob b3" />
      <div className="grid" /><div className="noise" />
    </div>
  );
}
