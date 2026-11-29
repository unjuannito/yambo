import { useTranslation } from "react-i18next";
import { formatAmount, placementLogos, type Subsidy } from "~/services/subsidyService";
import { subsidyPath } from "~/utils/publicPaths";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faHandHoldingHeart, faArrowRight, faCoins } from "@fortawesome/free-solid-svg-icons";
import SubsidyLogos from "./SubsidyLogos";

interface ProjectSubsidySpotlightProps {
    subsidy: Subsidy;
    /** Ubicación cuyos logos enseña la tarjeta (project:<id>). */
    placementKey: string;
    delayMs?: number;
}

/**
 * Tarjeta destacada de subvención para la ficha de proyecto: a diferencia de
 * `SubsidyCard` (pensada para listados densos), ocupa todo el ancho
 * disponible para dar protagonismo a los logos de apoyo y al título.
 */
export default function ProjectSubsidySpotlight({ subsidy, placementKey, delayMs = 0 }: ProjectSubsidySpotlightProps) {
    const { t } = useTranslation();
    const logos = placementLogos(subsidy, placementKey);

    return (
        <a
            href={subsidyPath(subsidy)}
            className="group fade-up block"
            style={{ animationDelay: `${delayMs}ms` }}
        >
            <div className="relative overflow-hidden rounded-3xl border border-gray-100 bg-white shadow-sm hover-lift transition-all p-6 md:p-8 flex flex-col md:flex-row md:items-center gap-6">
                <span className="absolute inset-y-0 left-0 w-1.5 [background-color:var(--pc-text)]" aria-hidden="true" />

                <div className="flex-shrink-0 flex items-center justify-center gap-4 flex-wrap rounded-2xl bg-gray-50 px-6 py-5 md:w-72 md:min-h-[6.5rem]">
                    {logos.length > 0 ? (
                        <SubsidyLogos logos={logos} size="lg" className="justify-center" />
                    ) : (
                        <FontAwesomeIcon icon={faHandHoldingHeart} className="w-10 h-10 [color:var(--pc-text)]" />
                    )}
                </div>

                <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-4 flex-wrap mb-2">
                        <div className="min-w-0">
                            <div className="flex items-center gap-2 mb-2 flex-wrap">
                                <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-yambo-green-50 text-yambo-green-600">
                                    {subsidy.year}
                                </span>
                                <span className="text-sm text-gray-500">{subsidy.funder}</span>
                            </div>
                            <h3 className="text-xl md:text-2xl font-bold text-yambo-black font-display group-hover:text-yambo-green-600 transition-colors">
                                {subsidy.title}
                            </h3>
                        </div>
                        <div className="flex-shrink-0 flex items-center gap-3 rounded-2xl bg-yambo-green-50/60 px-4 py-2.5">
                            <FontAwesomeIcon icon={faCoins} className="w-5 h-5 text-yambo-green-600" />
                            <div>
                                <p className="text-[11px] font-semibold uppercase tracking-wide text-yambo-green-600/80 leading-none mb-0.5">
                                    {t("public.subsidyAmount")}
                                </p>
                                <p className="text-xl md:text-2xl font-extrabold text-yambo-green-700 font-display leading-none whitespace-nowrap">
                                    {formatAmount(subsidy.amount)}
                                </p>
                            </div>
                        </div>
                    </div>
                    {subsidy.description && (
                        <p className="text-sm text-gray-500 leading-relaxed line-clamp-2 mb-4 max-w-2xl">
                            {subsidy.description}
                        </p>
                    )}
                    <span className="inline-flex items-center gap-1.5 text-sm font-semibold px-4 py-2 rounded-full bg-yambo-green-50 text-yambo-green-600 transition-colors group-hover:bg-yambo-green-600 group-hover:text-white">
                        {t("public.subsidiesViewPlain")}
                        <FontAwesomeIcon icon={faArrowRight} className="w-3 h-3" />
                    </span>
                </div>
            </div>
        </a>
    );
}
