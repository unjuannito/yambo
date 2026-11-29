import { isRouteErrorResponse, redirect, useLoaderData, useRouteError } from "react-router";
import { useTranslation } from "react-i18next";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faArrowLeft, faArrowRight, faBuilding, faCoins, faDiagramProject, faChartPie } from "@fortawesome/free-solid-svg-icons";
import SubsidyLogos from "~/components/public/SubsidyLogos";
import { getActiveProjects, getProjectDetail, getPublicSubsidy } from "~/services/publicService.server";
import {
    ARCHIVE_PLACEMENT,
    formatAmount,
    placementLogos,
    publicSubsidyActivities,
    subsidyProjectLinks,
    type Subsidy,
} from "~/services/subsidyService";
import { getSiteUrl } from "~/utils/env.server";
import { activityPath, projectPath, subsidyPath } from "~/utils/publicPaths";
import { buildMeta, metaDescription } from "~/utils/seo";
import type { Route } from "./+types/subvencion";

/** Paleta de acento para el gráfico de reparto (colores ya usados en la marca). */
const CHART_COLORS = ["#33a35e", "#906bac", "#4ecdc4", "#ffa07a", "#ffd93d", "#2a8a4e", "#624878"];
const CHART_OTHER_COLOR = "#e5e7eb";

export async function loader({ params }: Route.LoaderArgs) {
    const subsidy = await getPublicSubsidy(params.id);
    // Los enlaces antiguos llevan el id: se envían a la URL con nombre
    if (subsidy.slug && params.id !== subsidy.slug) {
        throw redirect(subsidyPath(subsidy), 301);
    }
    const active = subsidy.projectIds.length ? await getActiveProjects().catch(() => []) : [];
    const projects = await Promise.all(subsidyProjectLinks(subsidy, active).map(async link => {
        if (link.name) return link;
        const project = await getProjectDetail(link.id).catch(() => null);
        return project ? { ...link, name: project.name, href: projectPath(project) } : link;
    }));
    return { subsidy, projects, siteUrl: getSiteUrl() };
}

export function meta({ data }: Route.MetaArgs) {
    const { t } = useTranslation();
    if (!data) return [{ title: t("public.subsidyNotFound") }, { name: "robots", content: "noindex" }];
    const { subsidy, siteUrl } = data;
    return buildMeta({
        siteUrl,
        path: subsidyPath(subsidy),
        title: `${subsidy.title} | Yambo`,
        description: metaDescription(subsidy.description || t("public.subsidiesMetaDescription")),
    });
}

interface BreakdownSegment {
    key: string;
    label: string;
    amount: number;
    color: string;
    href: string | null;
}

/** Reparto del importe: actividades públicas y, si queda algo sin asignar a ellas, el resto. */
function breakdownSegments(subsidy: Subsidy, otherLabel: string): BreakdownSegment[] {
    const activities = publicSubsidyActivities(subsidy);
    if (activities.length === 0) return [];
    const segments: BreakdownSegment[] = activities.map((a, i) => ({
        key: a.activityId,
        label: a.activityName ?? a.activityId,
        amount: a.amount,
        color: CHART_COLORS[i % CHART_COLORS.length],
        href: activityPath({ id: a.activityId, slug: a.activitySlug }),
    }));
    const rest = Math.round((subsidy.amount - activities.reduce((sum, a) => sum + a.amount, 0)) * 100) / 100;
    if (rest > 0) {
        segments.push({ key: "rest", label: otherLabel, amount: rest, color: CHART_OTHER_COLOR, href: null });
    }
    return segments;
}

function SubsidyBreakdown({ subsidy }: { subsidy: Subsidy }) {
    const { t } = useTranslation();
    const segments = breakdownSegments(subsidy, t("public.subsidyBreakdownRest"));
    if (segments.length === 0) return null;

    const total = segments.reduce((sum, s) => sum + s.amount, 0);
    let start = 0;
    const gradient = segments
        .map((s) => {
            const end = start + (s.amount / total) * 100;
            const stop = `${s.color} ${start.toFixed(2)}% ${end.toFixed(2)}%`;
            start = end;
            return stop;
        })
        .join(", ");
    const percent = (amount: number) =>
        new Intl.NumberFormat("es-ES", { style: "percent", maximumFractionDigits: 1 }).format(amount / total);

    return (
        <section className="mb-10 fade-up" style={{ animationDelay: "0.18s" }} aria-labelledby="subsidy-breakdown-heading">
            <h2 id="subsidy-breakdown-heading" className="mb-1 text-2xl font-bold font-display text-yambo-black flex items-center gap-2">
                <FontAwesomeIcon icon={faChartPie} className="w-5 h-5 text-yambo-purple-500" />
                {t("public.subsidyBreakdown")}
            </h2>
            <p className="text-sm text-gray-400 mb-5">{t("public.subsidyBreakdownDesc")}</p>

            <div className="rounded-3xl border border-gray-100 bg-white p-6 shadow-sm flex flex-col md:flex-row md:items-center gap-8">
                <div
                    role="img"
                    aria-label={segments.map((s) => `${s.label}: ${formatAmount(s.amount)}`).join("; ")}
                    className="relative mx-auto md:mx-0 h-44 w-44 shrink-0 rounded-full"
                    style={{ background: `conic-gradient(${gradient})` }}
                >
                    <div className="absolute inset-5 rounded-full bg-white flex flex-col items-center justify-center text-center">
                        <span className="text-[11px] font-semibold uppercase tracking-wide text-gray-400">
                            {t("public.subsidyAmount")}
                        </span>
                        <span className="text-lg font-extrabold text-yambo-green-700 font-display leading-tight">
                            {formatAmount(subsidy.amount)}
                        </span>
                    </div>
                </div>

                <ul className="flex-1 min-w-0 space-y-1">
                    {segments.map((s) => {
                        const row = (
                            <>
                                <div className="flex items-center justify-between gap-3 mb-1 text-sm">
                                    <span className="flex items-center gap-2 min-w-0">
                                        <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: s.color }} />
                                        <span className={`truncate font-semibold ${s.href ? "text-yambo-black group-hover:text-yambo-green-600 transition-colors" : "text-gray-500"}`}>
                                            {s.label}
                                        </span>
                                    </span>
                                    <span className="shrink-0 whitespace-nowrap">
                                        <span className="font-bold text-yambo-black">{formatAmount(s.amount)}</span>
                                        <span className="ml-2 text-xs text-gray-400">{percent(s.amount)}</span>
                                    </span>
                                </div>
                                <div className="h-2 w-full rounded-full bg-gray-100 overflow-hidden">
                                    <div
                                        className="h-full rounded-full"
                                        style={{ width: `${(s.amount / total) * 100}%`, backgroundColor: s.color }}
                                    />
                                </div>
                                {s.href && (
                                    <span className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold text-yambo-green-600 group-hover:text-yambo-green-700">
                                        {t("public.subsidyBreakdownViewActivity")}
                                        <FontAwesomeIcon icon={faArrowRight} className="w-2.5 h-2.5 transition-transform group-hover:translate-x-0.5" />
                                    </span>
                                )}
                            </>
                        );
                        return (
                            <li key={s.key}>
                                {s.href ? (
                                    <a
                                        href={s.href}
                                        className="group block rounded-2xl px-3 py-2.5 -mx-3 hover:bg-yambo-green-50/60 transition-colors"
                                    >
                                        {row}
                                    </a>
                                ) : (
                                    <div className="px-3 py-2.5 -mx-3">{row}</div>
                                )}
                            </li>
                        );
                    })}
                </ul>
            </div>
        </section>
    );
}

export default function SubsidyDetail() {
    const { t } = useTranslation();
    const { subsidy, projects } = useLoaderData<typeof loader>();
    const logos = placementLogos(subsidy, ARCHIVE_PLACEMENT);

    return (
        <section className="w-full bg-gradient-to-b from-yambo-purple-50/30 to-yambo-white min-h-screen pt-12 pb-16">
            <article className="max-w-4xl mx-auto px-4">
                <a
                    href="/subvenciones"
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-yambo-green-600 hover:text-yambo-green-700 transition-colors mb-6"
                >
                    <FontAwesomeIcon icon={faArrowLeft} className="w-3 h-3" />
                    {t("public.subsidyBackToList")}
                </a>

                <div className="mb-8 fade-up">
                    <div className="flex items-center gap-3 mb-2 flex-wrap">
                        <h1 className="text-4xl font-extrabold text-yambo-black font-display">{subsidy.title}</h1>
                        <span className="text-sm font-semibold px-3 py-1 rounded-full bg-yambo-green-50 text-yambo-green-600">
                            {subsidy.year}
                        </span>
                    </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2 mb-10 fade-up" style={{ animationDelay: "0.1s" }}>
                    <div className="flex items-start gap-4 rounded-3xl border border-gray-100 bg-white p-5 shadow-sm">
                        <div className="flex-shrink-0 w-12 h-12 rounded-2xl flex items-center justify-center bg-yambo-purple-50">
                            <FontAwesomeIcon icon={faBuilding} className="w-5 h-5 text-yambo-purple-500" />
                        </div>
                        <div className="min-w-0">
                            <p className="text-xs text-gray-400 mb-1">{t("public.subsidyFunder")}</p>
                            <p className="text-yambo-black font-semibold break-words">{subsidy.funder}</p>
                        </div>
                    </div>
                    <div className="flex items-start gap-4 rounded-3xl border border-gray-100 bg-white p-5 shadow-sm">
                        <div className="flex-shrink-0 w-12 h-12 rounded-2xl flex items-center justify-center bg-yambo-green-50">
                            <FontAwesomeIcon icon={faCoins} className="w-5 h-5 text-yambo-green-600" />
                        </div>
                        <div className="min-w-0">
                            <p className="text-xs text-gray-400 mb-1">{t("public.subsidyAmount")}</p>
                            <p className="text-yambo-black font-semibold">{formatAmount(subsidy.amount)}</p>
                        </div>
                    </div>
                </div>

                {subsidy.description && (
                    <section className="mb-10 fade-up" style={{ animationDelay: "0.15s" }}>
                        <h2 className="mb-3 text-2xl font-bold font-display text-yambo-black">
                            {t("public.subsidyDescription")}
                        </h2>
                        <p className="whitespace-pre-wrap text-gray-600 text-lg leading-relaxed">
                            {subsidy.description}
                        </p>
                    </section>
                )}

                <SubsidyBreakdown subsidy={subsidy} />

                {logos.length > 0 && (
                    <section className="mb-10 fade-up" style={{ animationDelay: "0.2s" }}>
                        <h2 className="mb-4 text-2xl font-bold font-display text-yambo-black">
                            {t("public.subsidyLogos")}
                        </h2>
                        <SubsidyLogos logos={logos} />
                    </section>
                )}

                {projects.length > 0 && (
                    <section className="fade-up" style={{ animationDelay: "0.25s" }}>
                        <h2 className="mb-4 text-2xl font-bold font-display text-yambo-black">
                            {t("public.subsidyProjects")}
                        </h2>
                        <div className="grid gap-3 sm:grid-cols-2">
                            {projects.map(project => (
                                <a
                                    key={project.id}
                                    href={project.href}
                                    className="group flex items-center gap-3 rounded-2xl border border-gray-100 bg-white p-4 shadow-sm hover-lift transition-all"
                                >
                                    <div className="flex-shrink-0 w-10 h-10 rounded-xl flex items-center justify-center bg-yambo-purple-50">
                                        <FontAwesomeIcon icon={faDiagramProject} className="w-4 h-4 text-yambo-purple-500" />
                                    </div>
                                    <span className="font-semibold text-yambo-black group-hover:text-yambo-green-600 transition-colors">
                                        {project.name ?? project.id}
                                    </span>
                                </a>
                            ))}
                        </div>
                    </section>
                )}
            </article>
        </section>
    );
}

export function ErrorBoundary() {
    const { t } = useTranslation();
    const error = useRouteError();
    if (!isRouteErrorResponse(error) || error.status !== 404) throw error;
    return (
        <section className="w-full bg-yambo-white min-h-screen pt-12 pb-16">
            <div className="max-w-4xl mx-auto px-4 text-center py-20">
                <p className="text-6xl mb-4">-</p>
                <h1 className="mb-5 text-2xl font-bold text-yambo-black">{t("public.subsidyNotFound")}</h1>
                <a href="/subvenciones" className="inline-flex items-center gap-1.5 text-yambo-green-600 hover:underline font-semibold">
                    <FontAwesomeIcon icon={faArrowLeft} className="w-3 h-3" />
                    {t("public.subsidyBackToList")}
                </a>
            </div>
        </section>
    );
}
