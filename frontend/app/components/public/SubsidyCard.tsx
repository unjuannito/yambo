import { useTranslation } from "react-i18next";
import {
    formatAmount,
    placementLogos,
    type Subsidy,
    type SubsidyProjectLink,
} from "~/services/subsidyService";
import { subsidyPath } from "~/utils/publicPaths";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faArrowRight, faHandHoldingHeart, faDiagramProject } from "@fortawesome/free-solid-svg-icons";
import SubsidyLogos from "./SubsidyLogos";

interface SubsidyCardProps {
    subsidy: Subsidy;
    /** Ubicación cuyo logos enseña la tarjeta (archive, home, project:<id>). */
    placementKey: string;
    /** Retardo de la animada de entrada, en ms. */
    delayMs?: number;
    /** Muestra el importe de la subvención (apagado por defecto: ver nota abajo). */
    showAmount?: boolean;
    /** Proyectos a los que apoya, si se quieren listar en la tarjeta (p. ej. histórico). */
    projectLinks?: SubsidyProjectLink[];
}

/**
 * Tarjeta resumen de subvención para listados (histórico, portada, fichas de
 * proyecto). Por defecto NO muestra el importe ni los proyectos para no
 * sobrecargar listados densos; el histórico (`/subvenciones`) los activa
 * explícitamente con `showAmount` y `projectLinks`.
 */
export default function SubsidyCard({ subsidy, placementKey, delayMs = 0, showAmount = false, projectLinks = [] }: SubsidyCardProps) {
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
                <div className="flex items-center gap-2 mb-3">
                    {logos.length > 0 && (
                        <span className="text-sm text-gray-500">{subsidy.funder}</span>
                    )}
                    <span className="ml-auto text-xs font-semibold px-2.5 py-0.5 rounded-full bg-yambo-green-50 text-yambo-green-600">
                        {subsidy.year}
                    </span>
                </div>
                {showAmount && subsidy.amount != null && (
                    <p className="text-yambo-green-700 font-extrabold text-xl mb-3">
                        {formatAmount(subsidy.amount)}
                    </p>
                )}
                {projectLinks.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 mb-4 text-xs text-gray-500">
                        <FontAwesomeIcon icon={faDiagramProject} className="w-3 h-3 text-yambo-purple-400" />
                        {projectLinks.map((link, idx) => (
                            <span key={link.id}>
                                {link.name ?? link.id}
                                {idx < projectLinks.length - 1 && <span className="text-gray-300">,</span>}
                            </span>
                        ))}
                    </div>
                )}
                <span className="mt-auto inline-flex items-center gap-1 text-sm font-semibold text-yambo-green-600 group-hover:text-yambo-green-700 transition-colors">
                    {t("public.subsidiesView")}
                    <FontAwesomeIcon icon={faArrowRight} className="w-3 h-3" />
                </span>
            </div>
        </a>
    );
}
