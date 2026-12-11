/* eslint-disable @next/next/no-img-element -- avatars come from Google, Facebook or our own upload route */
// People are round; everything else on the site has sharp corners
export function Avatar({ name, image, size = 40 }: { name: string; image: string | null; size?: number }) {
  const style = { width: size, height: size };
  if (image) return <img src={image} alt="" style={style} className="shrink-0 rounded-full bg-navy-100 object-cover" />;
  return (
    <span
      style={{ ...style, fontSize: size * 0.4 }}
      className="grid shrink-0 place-items-center rounded-full bg-brand font-semibold text-white"
      aria-hidden
    >
      {name.trim().charAt(0).toUpperCase()}
    </span>
  );
}
