import { isRouteErrorResponse, useLoaderData, useRouteError } from "react-router";
import { useTranslation } from "react-i18next";
import SubsidyLogos from "~/components/public/SubsidyLogos";
import { getActiveProjects, getProjectDetail, getPublicSubsidy } from "~/services/publicService.server";
import { ARCHIVE_PLACEMENT, formatAmount, placementLogos, subsidyProjectLinks } from "~/services/subsidyService";
import { getSiteUrl } from "~/utils/env.server";
import { projectPath, subsidyPath } from "~/utils/publicPaths";
import { buildMeta, metaDescription } from "~/utils/seo";
import type { Route } from "./+types/subvencion";

export async function loader({ params }: Route.LoaderArgs) {
    if (!/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(params.id)) {
        throw new Response(null, { status: 404, statusText: "Not Found" });
    }
    const subsidy = await getPublicSubsidy(params.id);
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

export default function SubsidyDetail() {
    const { t } = useTranslation();
    const { subsidy, projects } = useLoaderData<typeof loader>();
    const logos = placementLogos(subsidy, ARCHIVE_PLACEMENT);
    return (
        <article className="max-w-4xl mx-auto px-4 py-12">
            <a href="/subvenciones" className="font-semibold text-yambo-green-700">{t("public.subsidyBackToList")}</a>
            <h1 className="mt-5 text-4xl font-extrabold font-display text-yambo-black">{subsidy.title}</h1>
            <p className="mt-2 text-gray-600">{subsidy.year}</p>
            <dl className="mt-6 grid gap-4 sm:grid-cols-2 rounded-3xl border border-gray-100 bg-white p-5">
                <div><dt className="text-gray-600">{t("public.subsidyFunder")}</dt><dd className="font-semibold">{subsidy.funder}</dd></div>
                <div><dt className="text-gray-600">{t("public.subsidyAmount")}</dt><dd className="font-semibold">{formatAmount(subsidy.amount)}</dd></div>
            </dl>
            {subsidy.description && <section className="mt-8">
                <h2 className="mb-3 text-2xl font-bold font-display">{t("public.subsidyDescription")}</h2>
                <p className="whitespace-pre-wrap text-gray-700">{subsidy.description}</p>
            </section>}
            {logos.length > 0 && <section className="mt-8">
                <h2 className="mb-3 text-2xl font-bold font-display">{t("public.subsidyLogos")}</h2>
                <SubsidyLogos logos={logos} />
            </section>}
            {projects.length > 0 && <section className="mt-8">
                <h2 className="mb-3 text-2xl font-bold font-display">{t("public.subsidyProjects")}</h2>
                <ul className="space-y-2">
                    {projects.map(project => <li key={project.id}><a className="text-yambo-green-700 underline" href={project.href}>{project.name ?? project.id}</a></li>)}
                </ul>
            </section>}
        </article>
    );
}

export function ErrorBoundary() {
    const { t } = useTranslation();
    const error = useRouteError();
    if (!isRouteErrorResponse(error) || error.status !== 404) throw error;
    return (
        <div className="max-w-4xl mx-auto px-4 py-12">
            <h1 className="mb-5 text-4xl font-extrabold font-display">{t("public.subsidyNotFound")}</h1>
            <a href="/subvenciones" className="text-yambo-green-700 underline">{t("public.subsidyBackToList")}</a>
        </div>
    );
}