import { useState } from "react";
import { redirect, useLoaderData } from "react-router";
import { useTranslation } from "react-i18next";
import ProjectSubsidySpotlight from "~/components/public/ProjectSubsidySpotlight";
import { projectPlacementKey, subsidiesForProject } from "~/services/subsidyService";
import { getProjectDetail, getPublicSubsidies } from "~/services/publicService.server";
import type { ProjectDetail, StaffMember, ProjectGroupDetail } from "~/services/publicService";
import StaffCard from "~/components/StaffCard";
import { projectColor } from "~/utils/projectColor";
import type { Route } from "./+types/proyecto";
import { getSiteUrl } from "~/utils/env.server";
import { projectJsonLd, breadcrumbJsonLd } from "~/utils/jsonld";
import { buildMeta, metaDescription } from "~/utils/seo";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faArrowLeft, faEnvelope, faMagnifyingGlass, faUserGroup, faLayerGroup } from "@fortawesome/free-solid-svg-icons";
import { projectPath } from "~/utils/publicPaths";
import { ResponsiveImage } from "~/components/common/ResponsiveImage";
import { projectCardVersion, shareImagePaths } from "~/utils/shareCards";

export async function loader({ params }: Route.LoaderArgs) {
  // 404 si no existe o no es público, 503 si el backend no responde (ver publicService).
  // Antes cualquier fallo daba 404, así que una caída del backend retiraba la página.
  const project: ProjectDetail = await getProjectDetail(params.projectId!);
  // Los enlaces antiguos llevan el id: se envían a la URL con nombre
  if (project.slug && params.projectId !== project.slug) {
    throw redirect(projectPath(project), 301);
  }
  const subsidies = await getPublicSubsidies().catch(() => []);
  return { project, subsidies: subsidiesForProject(subsidies, project.id), siteUrl: getSiteUrl() };
}

export function meta({ data }: Route.MetaArgs) {
  const { t } = useTranslation();
  const project = data?.project;
  const seo = project?.seo;
  const siteUrl = data?.siteUrl ?? "";

  const title = project ? `${project.name} | Yambo` : t('public.projectNotFound');
  const description = seo?.metaDescription || project?.description || t('public.projectsMetaDescription');
  const pageUrl = project ? `${siteUrl}${projectPath(project)}` : `${siteUrl}/proyectos`;

  return [
    ...buildMeta({
      siteUrl,
      path: project ? projectPath(project) : "/proyectos",
      title,
      description: metaDescription(description),
      image: project ? shareImagePaths.project(project, projectCardVersion(project)) : null,
      imageAlt: project?.name,
      // Un proyecto archivado sigue siendo visitable, pero no debe salir en buscadores
      index: project?.active !== false,
    }),
    ...(project ? [
      { "script:ld+json": projectJsonLd(project, siteUrl) },
      { "script:ld+json": breadcrumbJsonLd([
          { name: t('nav.home'), url: siteUrl },
          { name: t('public.projectsTitle'), url: `${siteUrl}/proyectos` },
          { name: project.name, url: pageUrl },
      ]) },
    ] : []),
  ];
}

function getProjectRole(member: StaffMember, projectName: string): 'COORDINATOR' | 'MONITOR' | 'BOTH' {
  const projectGroups = member.groups.filter(g => g.projectName === projectName);
  const isCoord = projectGroups.some(g => g.role === 'COORDINATOR');
  const isMon = projectGroups.some(g => g.role === 'MONITOR');
  if (isCoord && isMon) return 'BOTH';
  if (isCoord) return 'COORDINATOR';
  return 'MONITOR';
}

export default function Proyecto() {
  const { t } = useTranslation();
  const { project, subsidies } = useLoaderData<typeof loader>();
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);
  const [searchText, setSearchText] = useState("");

  const namedGroups: ProjectGroupDetail[] = project?.groups.filter(g => g.name) ?? [];
  const allStaff = project?.staff ?? [];
  const coordinators = allStaff.filter(m => {
    const role = getProjectRole(m, project?.name ?? "");
    return role === 'COORDINATOR' || role === 'BOTH';
  });
  const monitors = allStaff.filter(m => {
    const role = getProjectRole(m, project?.name ?? "");
    return role === 'MONITOR' || role === 'BOTH';
  });

  const filteredMonitors: StaffMember[] = monitors.filter((monitor) => {
    if (selectedGroupId) {
      const hasGroup = monitor.groups.some(g => g.id === selectedGroupId);
      if (!hasGroup) return false;
    }
    if (searchText.trim()) {
      const search = searchText.toLowerCase().trim();
      if (!`${monitor.name} ${monitor.nickname ?? ""}`.toLowerCase().includes(search)) return false;
    }
    return true;
  });

  const filteredCoordinators: StaffMember[] = coordinators.filter((c) => {
    if (searchText.trim()) {
      const search = searchText.toLowerCase().trim();
      if (!`${c.name} ${c.nickname ?? ""}`.toLowerCase().includes(search)) return false;
    }
    return true;
  });

  if (!project) {
    return (
      <section className="w-full bg-yambo-white min-h-screen pt-12 pb-16">
        <div className="max-w-6xl mx-auto px-4 text-center py-20">
          <p className="text-6xl mb-4">-</p>
          <h1 className="text-2xl font-bold text-yambo-black mb-4">{t('public.projectNotFound')}</h1>
          <a href="/proyectos" className="inline-flex items-center gap-1.5 text-yambo-green-600 hover:underline font-semibold">
            <FontAwesomeIcon icon={faArrowLeft} className="w-3 h-3" />
            {t('public.projectBackToProjects')}
          </a>
        </div>
      </section>
    );
  }

  const pc = projectColor(project.id, project.signatureColor);
  const coordinationEmail = project.coordinationEmail?.trim();

  return (
    <section
      className="w-full bg-gradient-to-b from-yambo-purple-50/30 to-yambo-white min-h-screen pt-12 pb-16"
      style={{
        '--pc-text': pc.text,
        '--pc-text-hover': pc.textHover,
        '--pc-bg': pc.bg,
        '--pc-border': pc.border,
      } as React.CSSProperties}
    >
      <div className="max-w-8xl mx-auto px-4">
        <a href="/proyectos" className="inline-flex items-center gap-1.5 text-sm font-semibold mb-6 transition-colors [color:var(--pc-text)] hover:[color:var(--pc-text-hover)]">
          <FontAwesomeIcon icon={faArrowLeft} className="w-3 h-3" />
          {t('public.projectBackToList')}
        </a>

        {/* Project hero */}
        <div className="mb-8 fade-up">
          {project.image ? (
            <div className="relative w-full h-64 sm:h-80 md:h-[22rem] rounded-3xl overflow-hidden mb-6 shadow-lg">
              <ResponsiveImage
                src={project.image}
                alt={project.name}
                className="w-full h-full object-cover"
                sizes="(min-width: 1024px) 1024px, 100vw"
                priority
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/10 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 p-6 sm:p-8 flex items-center gap-3 flex-wrap">
                <h1 className="text-3xl sm:text-5xl font-extrabold text-white font-display drop-shadow-sm">
                  {project.name}
                </h1>
                {project.season && (
                  <span className="text-sm font-semibold px-3 py-1 rounded-full bg-white/95 [color:var(--pc-text)]">
                    {project.season}
                  </span>
                )}
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-3 mb-2 flex-wrap">
              <h1 className="text-4xl font-extrabold text-yambo-black font-display"
                style={project.signatureColor ? { textDecorationLine: 'underline', textDecorationColor: project.signatureColor, textUnderlineOffset: '6px', textDecorationThickness: '3px' } : undefined}
              >{project.name}</h1>
              {project.season && (
                <span className="text-sm font-semibold px-3 py-1 rounded-full [background-color:var(--pc-bg)] [color:var(--pc-text)]">
                  {project.season}
                </span>
              )}
            </div>
          )}
          {project.description && (
            <p className="text-gray-500 text-lg max-w-3xl text-justify whitespace-pre-line">{project.description}</p>
          )}

          {(allStaff.length > 0 || namedGroups.length > 0) && (
            <div className="flex flex-wrap items-center gap-2 mt-4">
              {allStaff.length > 0 && (
                <span className="inline-flex items-center gap-1.5 text-sm font-medium px-3 py-1.5 rounded-full bg-gray-100 text-gray-600">
                  <FontAwesomeIcon icon={faUserGroup} className="w-3.5 h-3.5" />
                  {t("public.projectTeamCount", { count: allStaff.length })}
                </span>
              )}
              {namedGroups.length > 0 && (
                <span className="inline-flex items-center gap-1.5 text-sm font-medium px-3 py-1.5 rounded-full bg-gray-100 text-gray-600">
                  <FontAwesomeIcon icon={faLayerGroup} className="w-3.5 h-3.5" />
                  {t("public.projectGroupsCount", { count: namedGroups.length })}
                </span>
              )}
            </div>
          )}
        </div>

        {subsidies.length > 0 && (
          <section className="mb-10 fade-up" style={{ animationDelay: "0.1s" }} aria-labelledby="project-subsidies-heading">
            <h2 id="project-subsidies-heading" className="mb-1 font-display text-2xl font-bold text-yambo-black">
              {t("public.projectSubsidies")}
            </h2>
            <p className="text-gray-400 text-sm mb-4">{t("public.projectSubsidiesDesc")}</p>
            <div className="space-y-4">
              {subsidies.map((subsidy, index) => (
                <ProjectSubsidySpotlight
                  key={subsidy.id}
                  subsidy={subsidy}
                  placementKey={projectPlacementKey(project.id)}
                  delayMs={index * 60}
                />
              ))}
            </div>
          </section>
        )}

        {/* Coordination email (project-specific, independent from the staff list) */}
        {coordinationEmail && (
          <div className="mb-10 fade-up" style={{ animationDelay: "0.15s" }}>
            <h2 className="text-2xl font-bold text-yambo-black mb-4 font-display">{t('public.projectCoordinationEmail')}</h2>
            <div className="inline-flex items-start gap-4 rounded-3xl border bg-white p-5 shadow-sm [border-color:var(--pc-border)]">
              <div className="flex-shrink-0 w-12 h-12 rounded-2xl flex items-center justify-center [background-color:var(--pc-bg)]">
                <FontAwesomeIcon icon={faEnvelope} className="w-6 h-6 [color:var(--pc-text)]" />
              </div>
              <div className="min-w-0">
                <p className="text-xs text-gray-400 mb-1">{t('public.projectCoordinationEmailDesc')}</p>
                <a
                  href={`mailto:${coordinationEmail}`}
                  className="text-yambo-black font-semibold break-all text-base transition-colors hover:[color:var(--pc-text-hover)]"
                >
                  {coordinationEmail}
                </a>
              </div>
            </div>
          </div>
        )}

        {/* Coordinators */}
        {filteredCoordinators.length > 0 && (
          <div className="mb-10 fade-up" style={{ animationDelay: "0.2s" }}>
            <h2 className="text-2xl font-bold text-yambo-black mb-6 font-display">{t('public.projectCoordination')}</h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-6 stagger">
              {filteredCoordinators.map((coord) => (
                <StaffCard key={coord.id} member={coord} projectName={project.name} />
              ))}
            </div>
          </div>
        )}

        {/* Monitors */}
        <div className="mb-6 fade-up" style={{ animationDelay: "0.3s" }}>
          <h2 className="text-2xl font-bold text-yambo-black mb-6 font-display">{t('public.projectMonitorsTeam')}</h2>

          {/* Filters */}
          <div className="flex flex-col sm:flex-row gap-3 mb-6">
            <div className="relative flex-1 max-w-xs">
              <input
                type="text"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder={t('public.projectSearch')}
                className="w-full pl-10 pr-4 py-2.5 border border-gray-200 rounded-full text-sm focus:ring-2 focus:ring-yambo-green-300 focus:border-yambo-green-400 outline-none bg-white shadow-sm transition-all"
              />
              <FontAwesomeIcon
                icon={faMagnifyingGlass}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400"
              />
            </div>

            {namedGroups.length > 0 && (
              <div className="flex flex-wrap gap-2">
                <button type="button"
                  onClick={() => setSelectedGroupId(null)}
                  className={`px-4 py-2 rounded-full text-sm font-semibold transition-all ${
                    selectedGroupId === null
                      ? "bg-yambo-black text-white shadow-md"
                      : "bg-white text-gray-600 border border-gray-200 hover:border-gray-300"
                  }`}
                >
                  {t('common.all')}
                </button>
                {namedGroups.map((group) => {
                  const colors = projectColor(group.id);
                  const isSelected = selectedGroupId === group.id;
                  return (
                    <button type="button"
                      key={group.id}
                      onClick={() => setSelectedGroupId(group.id === selectedGroupId ? null : group.id)}
                      className="px-4 py-2 rounded-full text-sm font-semibold transition-all border hover:brightness-90"
                      style={
                        isSelected
                          ? { backgroundColor: colors.text, color: "#fff", borderColor: colors.text, boxShadow: "0 4px 6px -1px rgb(0 0 0 / 0.1)" }
                          : { backgroundColor: colors.bg, color: colors.text, borderColor: colors.border }
                      }
                    >
                      {group.name}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {(selectedGroupId || searchText.trim()) && (
            <div className="flex items-center gap-2 mb-4 text-sm text-gray-400">
              <span>
                {t('public.projectFilteredResult', { count: filteredMonitors.length })}
              </span>
              <button type="button"
                onClick={() => { setSelectedGroupId(null); setSearchText(""); }}
                className="text-yambo-green-600 hover:underline font-medium transition-colors hover:text-yambo-green-700"
              >
                {t('public.projectClearFilters')}
              </button>
            </div>
          )}

          {filteredMonitors.length > 0 ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-6 stagger">
              {filteredMonitors.map((monitor) => (
                <StaffCard key={monitor.id} member={monitor} projectName={project.name} />
              ))}
            </div>
          ) : (
            <div className="text-center py-12">
              <p className="text-6xl mb-4">-</p>
              <p className="text-gray-400">
                {monitors.length === 0
                  ? t('public.projectNoMonitors')
                  : t('public.projectNoMonitorsFiltered')}
              </p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
