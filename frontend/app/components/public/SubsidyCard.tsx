import { useTranslation } from "react-i18next";
import {
    placementLogos,
    type Subsidy,
} from "~/services/subsidyService";
import { subsidyPath } from "~/utils/publicPaths";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faHandHoldingHeart } from "@fortawesome/free-solid-svg-icons";
import SubsidyLogos from "./SubsidyLogos";

interface SubsidyCardProps {
    subsidy: Subsidy;
    /** Ubicación cuyo logos enseña la tarjeta (archive, home, project:<id>). */
    placementKey: string;
    /** Retardo de la animada de entrada, en ms. */
    delayMs?: number;
}

/**
 * Tarjeta resumen de subvención para listados (histórico, portada, fichas de
 * proyecto). Deliberadamente NO muestra el importe: solo lo hace la ficha de
 * detalle `/subvenciones/:id`, para no repetirlo en cada resumen.
 */
export default function SubsidyCard({ subsidy, placementKey, delayMs = 0 }: SubsidyCardProps) {
    const { t } = useTranslation();
    const logos = placementLogos(subsidy, placementKey);

    return (
        <a
            href={subsidyPath(subsidy)}
            className="group fade-up"
            style={{ animationDelay: `${delayMs}ms` }}
        >
            <div className="h-full bg-white rounded-3xl shadow-sm border border-gray-100 overflow-hidden hover-lift transition-all p-5 flex flex-col">
                <div className="min-h-[60px] flex items-center mb-4">
                    {logos.length > 0 ? (
                        <SubsidyLogos logos={logos} />
                    ) : (
                        <div className="flex items-center gap-3 w-full bg-yambo-purple-50 rounded-xl px-4 py-3">
                            <FontAwesomeIcon icon={faHandHoldingHeart} className="w-6 h-6 text-yambo-purple-400" />
                            <span className="text-xs font-semibold text-yambo-purple-500 uppercase tracking-wider">
                                {t("public.subsidyFunder")}: {subsidy.funder}
                            </span>
                        </div>
                    )}
                </div>
                <h3 className="text-lg font-bold text-yambo-black mb-1 group-hover:text-yambo-green-600 transition-colors">
                    {subsidy.title}
                </h3>
                <div className="flex items-center gap-2 mb-4">
                    {logos.length > 0 && (
                        <span className="text-sm text-gray-500">{subsidy.funder}</span>
                    )}
                    <span className="ml-auto text-xs font-semibold px-2.5 py-0.5 rounded-full bg-yambo-green-50 text-yambo-green-600">
                        {subsidy.year}
                    </span>
                </div>
                <span className="mt-auto inline-flex items-center gap-1 text-sm font-semibold text-yambo-green-600 group-hover:text-yambo-green-700 transition-colors">
                    {t("public.subsidiesView")}
                </span>
            </div>
        </a>
    );
}
