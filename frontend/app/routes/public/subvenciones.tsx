import { useLoaderData } from "react-router";
import { useTranslation } from "react-i18next";
import SubsidyCard from "~/components/public/SubsidyCard";
import { getPublicSubsidies } from "~/services/publicService.server";
import { ARCHIVE_PLACEMENT, type Subsidy } from "~/services/subsidyService";
import { getSiteUrl } from "~/utils/env.server";
import { buildMeta } from "~/utils/seo";
import type { Route } from "./+types/subvenciones";

export async function loader() {
    const subsidies = await getPublicSubsidies();
    const byYear = new Map<number, Subsidy[]>();
    for (const subsidy of subsidies) {
        const group = byYear.get(subsidy.year) ?? [];
        group.push(subsidy);
        byYear.set(subsidy.year, group);
    }
    return { years: [...byYear].sort(([a], [b]) => b - a), siteUrl: getSiteUrl() };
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
    const { years } = useLoaderData<typeof loader>();
    return (
        <div className="max-w-7xl mx-auto px-4 py-12">
            <h1 className="font-display text-4xl font-extrabold text-yambo-black">{t("public.subsidiesTitle")}</h1>
            <p className="mt-3 text-lg text-gray-600">{t("public.subsidiesSubtitle")}</p>
            {years.length === 0 && <p className="mt-8 text-gray-600">{t("public.subsidiesEmpty")}</p>}
            {years.map(([year, subsidies]) => (
                <section key={year} aria-labelledby={`subsidies-${year}`} className="mt-10">
                    <h2 id={`subsidies-${year}`} className="mb-4 text-2xl font-bold font-display">{year}</h2>
                    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
                        {subsidies.map(subsidy => <SubsidyCard key={subsidy.id} subsidy={subsidy} placementKey={ARCHIVE_PLACEMENT} />)}
                    </div>
                </section>
            ))}
        </div>
    );
}