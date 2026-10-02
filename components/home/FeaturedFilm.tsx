import { HugeiconsIcon } from "@hugeicons/react";
import { PlayIcon, ArrowUpRight01Icon } from "@hugeicons/core-free-icons";

const YT = "https://youtu.be/pVW0CJ8QSs0";

export default function FeaturedFilm() {
  return (
    <div className="wrap section" id="film">
      <a className="film2" href={YT} target="_blank" rel="noopener noreferrer">
        <img className="film2-bg" src="/images/film-bimz.jpg" alt="" />
        <span className="film2-play" aria-hidden="true">
          <HugeiconsIcon icon={PlayIcon} size={30} strokeWidth={1.6} />
        </span>
        <div className="film2-content">
          <div className="eyebrow">Featured film</div>
          <h2>Inside Bimz Hair.</h2>
          <p>A short film about the studio, the craft behind every piece, and the women we&apos;re lucky to work with.</p>
          <div className="film2-meta">
            <span>Film · length to confirm</span>
            <span>Frisco, Texas</span>
          </div>
          <span className="film2-cta">
            Watch on YouTube
            <HugeiconsIcon icon={ArrowUpRight01Icon} size={16} strokeWidth={2} />
          </span>
        </div>
      </a>
    </div>
  );
}
