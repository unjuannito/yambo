import { useMemo } from "react";
import { useLoaderData } from "react-router";
import { useTranslation } from "react-i18next";
import Hero from "~/components/home/Hero";
import AboutUs from "~/components/home/AboutUs";
import FeaturedProjects from "~/components/home/FeaturedProjects";
import SubsidyCard from "~/components/public/SubsidyCard";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faArrowRight } from "@fortawesome/free-solid-svg-icons";
import { HOME_PLACEMENT, insertSubsidiesSection, subsidiesVisibleOn, type Subsidy } from "~/services/subsidyService";
import ActivitiesPreview from "~/components/home/ActivitiesPreview";
import NoticesPreview from "~/components/home/NoticesPreview";
import StaffGallery from "~/components/home/StaffGallery";
import {
    getHomeSettings,
    getFeaturedProjects,
    getStaff,
    getPublicActivities,
    getPublicNotices,
    getContactSettings,
    getPublicSubsidies,
    backendUnavailable,
} from "~/services/publicService.server";
import { getSiteUrl } from "~/utils/env.server";
import { organizationJsonLd, webSiteJsonLd } from "~/utils/jsonld";
import { buildMeta } from "~/utils/seo";
import { homeCard, shareImagePaths } from "~/utils/shareCards";
import type { Route } from "./+types";

export function meta({ data }: Route.MetaArgs) {
    const { t } = useTranslation();
    const siteUrl = data?.siteUrl ?? "";
    const title = t("public.homeTitle");
    const description = t("public.homeDescription");
    const instagram = data?.contactSettings?.["contact.instagram"];
    const tiktok = data?.contactSettings?.["contact.tiktok"];

    return [
        ...buildMeta({ siteUrl, path: "", title, description, image: shareImagePaths.page("inicio", homeCard(data?.settings ?? {})), imageAlt: "Yambo, asociación juvenil en Alcobendas" }),
        { "script:ld+json": organizationJsonLd(siteUrl, { instagram, tiktok }) },
        { "script:ld+json": webSiteJsonLd(siteUrl) },
    ];
}

interface SectionConfig {
    id: string;
    visible: boolean;
    title: string;
}

export async function loader() {
    // Solo la configuración de la portada es imprescindible (decide qué secciones se pintan):
    // si falla, 503. Las secciones secundarias que fallen se pintan vacías y la portada
    // sigue sirviendo su contenido y sus enlaces en vez de caer entera con un 500.
    const [settings, contactSettings, projects, staff, activities, notices, subsidies] = await Promise.all([
        getHomeSettings().catch(() => {
            throw backendUnavailable();
        }),
        getContactSettings().catch((): Record<string, string> => ({})),
        getFeaturedProjects().catch(() => []),
        getStaff().catch(() => []),
        getPublicActivities().catch(() => []),
        getPublicNotices().catch(() => []),
        getPublicSubsidies().catch(() => []),
    ]);
    return { settings, contactSettings, projects, staff, activities, notices, subsidies: subsidiesVisibleOn(subsidies, HOME_PLACEMENT), siteUrl: getSiteUrl() };
}

const SECTION_COMPONENTS: Record<
    string,
    (props: {
        title: string;
        sectionIndex: number;
        settings: Record<string, string>;
        projects: any;
        staff: any;
        activities: any;
        notices: any;
        subsidies: Subsidy[];
    }) => React.ReactNode
> = {
    hero: ({ settings }) => (
        <Hero
            key="hero"
            title={settings["home.hero.title"]}
            subtitle={settings["home.hero.subtitle"]}
            image={settings["home.hero.image"]}
        />
    ),
    about: ({ title, sectionIndex, settings }) => (
        <AboutUs
            key="about"
            title={title}
            sectionIndex={sectionIndex}
            intro={settings["home.about.intro"]}
            bulletsJson={settings["home.about.bullets"]}
            image={settings["home.about.image"]}
        />
    ),
    projects: ({ title, sectionIndex, projects }) => (
        <FeaturedProjects key="projects" title={title} sectionIndex={sectionIndex} projects={projects} />
    ),
    subsidies: ({ title, subsidies }) => (
        <section key="subsidies" className="bg-yambo-purple-50/40 px-4 py-12">
            <div className="mx-auto max-w-6xl">
                <h2 className="mb-5 font-display text-3xl font-bold text-yambo-black">{title}</h2>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {subsidies.slice(0, 6).map((subsidy) => <SubsidyCard key={subsidy.id} subsidy={subsidy} placementKey={HOME_PLACEMENT} />)}
                </div>
                <a href="/subvenciones" className="mt-5 inline-flex items-center gap-1.5 font-semibold text-yambo-green-700 hover:underline">
                    <SubsidiesArchiveLabel />
                    <FontAwesomeIcon icon={faArrowRight} className="w-3 h-3" />
                </a>
            </div>
        </section>
    ),
    activities: ({ title, sectionIndex, activities }) => (
        <ActivitiesPreview key="activities" title={title} sectionIndex={sectionIndex} activities={activities} />
    ),
    staff: ({ title, sectionIndex, staff }) => (
        <StaffGallery key="staff" title={title} sectionIndex={sectionIndex} staff={staff} />
    ),
    notices: ({ title, sectionIndex, notices }) => (
        <NoticesPreview key="notices" title={title} sectionIndex={sectionIndex} notices={notices} />
    ),
};

function SubsidiesArchiveLabel() {
    const { t } = useTranslation();
    return t("public.subsidiesAll");
}

export default function Index() {
    const { t } = useTranslation();
    const { settings, projects, staff, activities, notices, subsidies } = useLoaderData<typeof loader>();

    const sections = useMemo<SectionConfig[]>(() => {
        const defaults: SectionConfig[] = [
            { id: "hero", visible: true, title: "" },
            { id: "about", visible: true, title: t("public.aboutSection") },
            { id: "projects", visible: true, title: t("public.featuredProjects") },
            { id: "activities", visible: true, title: t("public.activitiesTitle") },
            { id: "notices", visible: true, title: t("public.noticesTitle") },
            { id: "staff", visible: true, title: t("public.ourTeam") },
        ];

        const raw = settings["home.sections.config"];
        if (raw) {
            try {
                const parsed = JSON.parse(raw) as SectionConfig[];
                if (parsed.length > 0) {
                    // Sites configured before the "notices" section existed don't have it saved yet.
                    const missing = defaults.filter((d) => !parsed.some((p) => p.id === d.id));
                    return [...parsed, ...missing];
                }
            } catch {
                /* use defaults */
            }
        }
        return defaults;
    }, [settings, t]);
    const visibleSections = insertSubsidiesSection(sections, subsidies.length > 0, t("public.subsidiesHomeTitle"));

    const sharedProps = { settings, projects, staff, activities, notices, subsidies };

    return (
        <>
            {visibleSections.map((section, index) => {
                if (!section.visible) return null;
                // "monitors" is the former id of the staff section (configs saved before the rename)
                const Component = SECTION_COMPONENTS[section.id === "monitors" ? "staff" : section.id];
                if (!Component) return null;
                return Component({ title: section.title, sectionIndex: index, ...sharedProps });
            })}
        </>
    );
}
