import { useLoaderData } from "react-router";
import { useTranslation } from "react-i18next";
import SubsidyCard from "~/components/public/SubsidyCard";
import { getActiveProjects, getPublicSubsidies } from "~/services/publicService.server";
import { ARCHIVE_PLACEMENT, formatAmount, subsidyProjectLinks, type Subsidy } from "~/services/subsidyService";
import { getSiteUrl } from "~/utils/env.server";
import { buildMeta } from "~/utils/seo";
import type { Route } from "./+types/subvenciones";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faHandHoldingHeart, faCoins } from "@fortawesome/free-solid-svg-icons";

export async function loader() {
    const [subsidies, activeProjects] = await Promise.all([
        getPublicSubsidies(),
        getActiveProjects().catch(() => []),
    ]);
    const byYear = new Map<number, Subsidy[]>();
    for (const subsidy of subsidies) {
        const group = byYear.get(subsidy.year) ?? [];
        group.push(subsidy);
        byYear.set(subsidy.year, group);
    }
    return { years: [...byYear].sort(([a], [b]) => b - a), activeProjects, siteUrl: getSiteUrl() };
}

export function meta({ data }: Route.MetaArgs) {
    const { t } = useTranslation();
    return buildMeta({
        siteUrl: data?.siteUrl ?? "",
        path: "/subvenciones",
        title: t("public.subsidiesPageTitle"),
        description: t("public.subsidiesMetaDescription"),
    });
}

export default function SubsidiesArchive() {
    const { t } = useTranslation();
    const { years, activeProjects } = useLoaderData<typeof loader>();

    const allSubsidies = years.flatMap(([, subsidies]) => subsidies);
    const totalAmount = allSubsidies.reduce((sum, s) => sum + s.amount, 0);

    return (
        <section className="w-full bg-gradient-to-b from-yambo-purple-50/30 to-yambo-white min-h-screen pt-12 pb-16">
            <div className="max-w-8xl mx-auto px-4">
                <div className="fade-up">
                    <h1 className="font-display text-4xl font-extrabold text-yambo-black mb-2">{t("public.subsidiesTitle")}</h1>
                    <p className="text-lg text-gray-500 mb-8">{t("public.subsidiesSubtitle")}</p>
                </div>

                {allSubsidies.length > 0 && (
                    <div className="grid gap-4 sm:grid-cols-2 mb-10 fade-up" style={{ animationDelay: "0.1s" }}>
                        <div className="flex items-center gap-4 rounded-3xl border border-gray-100 bg-white p-5 shadow-sm">
                            <div className="flex-shrink-0 w-12 h-12 rounded-2xl flex items-center justify-center bg-yambo-purple-50">
                                <FontAwesomeIcon icon={faHandHoldingHeart} className="w-5 h-5 text-yambo-purple-500" />
                            </div>
                            <p className="text-yambo-black font-bold text-lg leading-tight">
                                {t("public.subsidiesStatsCount", { count: allSubsidies.length })}
                            </p>
                        </div>
                        <div className="flex items-center gap-4 rounded-3xl border border-gray-100 bg-white p-5 shadow-sm">
                            <div className="flex-shrink-0 w-12 h-12 rounded-2xl flex items-center justify-center bg-yambo-green-50">
                                <FontAwesomeIcon icon={faCoins} className="w-5 h-5 text-yambo-green-600" />
                            </div>
                            <div className="min-w-0">
                                <p className="text-xs text-gray-400 leading-none mb-1">{t("public.subsidiesStatsTotal")}</p>
                                <p className="text-yambo-green-700 font-extrabold text-lg leading-none">{formatAmount(totalAmount)}</p>
                            </div>
                        </div>
                    </div>
                )}

                {years.length === 0 && <p className="text-gray-500 text-lg">{t("public.subsidiesEmpty")}</p>}

                {years.map(([year, subsidies], yearIdx) => (
                    <section
                        key={year}
                        aria-labelledby={`subsidies-${year}`}
                        className="mb-10 fade-up"
                        style={{ animationDelay: `${0.15 + yearIdx * 0.05}s` }}
                    >
                        <h2 id={`subsidies-${year}`} className="mb-4 text-2xl font-bold font-display text-yambo-black">
                            {year}
                        </h2>
                        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5 stagger">
                            {subsidies.map(subsidy => (
                                <SubsidyCard
                                    key={subsidy.id}
                                    subsidy={subsidy}
                                    placementKey={ARCHIVE_PLACEMENT}
                                    showAmount
                                    projectLinks={subsidyProjectLinks(subsidy, activeProjects)}
                                />
                            ))}
                        </div>
                    </section>
                ))}
            </div>
        </section>
    );
}