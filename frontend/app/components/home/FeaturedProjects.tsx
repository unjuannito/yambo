import { useTranslation } from "react-i18next";
import type { FeaturedProject } from "~/services/publicService";
import { projectColor } from "~/utils/projectColor";
import SectionWrapper from "~/components/home/SectionWrapper";
import { projectPath } from "~/utils/publicPaths";
import { ResponsiveImage } from "~/components/common/ResponsiveImage";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faArrowRight } from "@fortawesome/free-solid-svg-icons";

interface FeaturedProjectsProps {
    projects: FeaturedProject[];
    title?: string;
    sectionIndex: number;
}

export default function FeaturedProjects({ projects, title, sectionIndex }: FeaturedProjectsProps) {
    const { t } = useTranslation();

    return (
        <SectionWrapper
            sectionIndex={sectionIndex}
            title={title}
            subtitle={t("public.projectsDescription")}
            blobs={[
                { color: "green", position: "top-10 -left-20", opacity: "opacity-40" },
                { color: "purple", position: "-bottom-10 right-10", opacity: "opacity-30" },
            ]}
        >
            <div className="flex gap-6 overflow-x-auto snap-x snap-mandatory px-4 pb-4 scrollbar-hide">
                {projects.map((project, idx) => {
                    const pc = projectColor(project.id, project.signatureColor);
                    return (
                        <div
                            key={project.id}
                            className="min-w-[300px] md:min-w-[380px] snap-start group fade-up"
                            style={{
                                animationDelay: `${idx * 100}ms`,
                                "--pc-text": pc.text,
                                "--pc-text-hover": pc.textHover,
                            } as React.CSSProperties}
                        >
                            <div
                                className="rounded-2xl p-[2px]"
                                style={{
                                    background: project.signatureColor
                                        ? `linear-gradient(135deg, ${project.signatureColor}, ${project.signatureColor}66)`
                                        : "linear-gradient(135deg, var(--color-yambo-green-400), var(--color-yambo-purple-400))",
                                }}
                            >
                                <div className="bg-white rounded-[calc(1rem-2px)] overflow-hidden">
                                    <div className="relative overflow-hidden">
                                        <ResponsiveImage
                                            src={project.image}
                                            alt={project.name}
                                            className="w-full h-56 object-contain group-hover:scale-105 transition-transform duration-500"
                                            sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
                                            maxWidth={1200}
                                        />
                                        <div className="absolute bottom-0 inset-x-0 h-24 bg-gradient-to-t from-white to-transparent" />
                                    </div>
                                    <div className="p-5">
                                        <h3 className="text-xl font-bold text-yambo-black mb-2 transition-colors group-hover:[color:var(--pc-text-hover)]">
                                            {project.name}
                                        </h3>
                                        <p className="text-gray-500 text-sm mb-4 line-clamp-3">
                                            {project.description}
                                        </p>
                                        <a
                                            href={projectPath(project)}
                                            className="inline-flex items-center gap-1 text-sm font-semibold transition-colors [color:var(--pc-text)] hover:[color:var(--pc-text-hover)]"
                                        >
                                            {t("public.projectsView")}
                                            <FontAwesomeIcon icon={faArrowRight} className="w-3 h-3" />
                                        </a>
                                    </div>
                                </div>
                            </div>
                        </div>
                    );
                })}
            </div>
        </SectionWrapper>
    );
}
