import { Link } from 'react-router-dom';
import { FiArrowRight } from 'react-icons/fi';
import { LuShirt, LuSmartphone, LuCookingPot } from 'react-icons/lu';
import { DEAL_GROUPS } from '../../config/heroSlides';

const ICONS = { shirt: LuShirt, phone: LuSmartphone, pot: LuCookingPot };

// Footer ke upar 3 deal dabbe. Har ek "Deals" page par le jata hai.
function DealGroups() {
  return (
    <section className="container-page pb-16" aria-label="Deals">
      <div className="grid gap-4 md:grid-cols-3">
        {DEAL_GROUPS.map((g, i) => {
          const Icon = ICONS[g.icon];
          return (
            <Link
              key={g.key}
              to={`/deals?group=${g.key}`}
              style={{ animationDelay: `${i * 80}ms` }}
              className="card hover-lift reveal group relative flex flex-col items-start gap-3 overflow-hidden bg-support-soft p-6"
            >
              <Icon aria-hidden="true" className="absolute -bottom-6 -right-4 h-36 w-36 text-support/15 transition duration-500 group-hover:scale-110 group-hover:-rotate-6" />
              <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-paper text-support shadow-card">
                <Icon size={24} />
              </span>
              <h3 className="font-display text-xl font-semibold">{g.title}</h3>
              <p className="max-w-[16rem] text-sm text-ink-soft">{g.text}</p>
              <span className="btn-accent btn-sm relative mt-2">
                See deals <FiArrowRight size={14} className="transition group-hover:translate-x-1" />
              </span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}

export default DealGroups;
