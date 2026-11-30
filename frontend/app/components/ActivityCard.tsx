import { useTranslation } from "react-i18next";
import type { Activity } from "~/types/activity";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
    faCalendarDays,
    faMapPin,
    faTag,
    faMoon,
    faChevronDown,
    faArrowRight,
    faCoins,
} from "@fortawesome/free-solid-svg-icons";
import { formatDateRange, stripMarkdown, getImageSrc } from "~/utils/activity-helpers";
import { activityPath } from "~/utils/publicPaths";
import { ResponsiveImage } from "~/components/common/ResponsiveImage";
import ElephantAvatar from "~/components/ElephantAvatar";

interface ActivityCardProps {
    activity: Activity;
    expanded: boolean;
    onToggle: () => void;
    compact?: boolean;
}

export default function ActivityCard({ activity, expanded, onToggle, compact }: ActivityCardProps) {
    const { t } = useTranslation();

    const dateRange = formatDateRange(activity);

    const descriptionPreview = activity.description
        ? stripMarkdown(activity.description).slice(0, compact ? 80 : 120)
        : null;

    const hasMore =
        activity.description &&
        stripMarkdown(activity.description).length > (compact ? 80 : 120);

    const imageSrc = getImageSrc(activity);
    const detailUrl = activityPath(activity);
    const subsidized = (activity.fundings?.length ?? 0) > 0;

    if (compact) {
        return (
            <article className="group flex overflow-hidden rounded-xl border border-gray-100 bg-white shadow-sm transition-all duration-300 hover:shadow-lg hover-lift">
                {/* Image */}
                {imageSrc ? (
                    <a
                        href={detailUrl}
                        className="w-24 sm:w-28 shrink-0 self-stretch"
                    >
                        <div className="h-full overflow-hidden bg-yambo-black">
                            <ResponsiveImage
                                src={imageSrc}
                                alt={activity.name}
                                className="h-full w-full object-cover"
                                sizes="160px"
                                maxWidth={320}
                            />
                        </div>
                    </a>
                ) : (
                    <div className="w-24 sm:w-28 shrink-0 self-stretch bg-yambo-purple-100 flex items-center justify-center">
                        <span className="font-display text-xl font-bold text-yambo-purple-300">
                            {activity.name.charAt(0)}
                        </span>
                    </div>
                )}

                {/* Content */}
                <div className="flex min-w-0 flex-1 flex-col p-3">
                    <a href={detailUrl}>
                        <h3 className="text-sm font-bold leading-tight text-yambo-black transition-colors group-hover:text-yambo-green-700 sm:text-base">
                            {activity.name}
                        </h3>
                    </a>

                    {activity.status && (
                        <span
                            className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold"
                            style={{ color: activity.status.color }}
                        >
                            <span
                                className="inline-block h-1.5 w-1.5 rounded-full"
                                style={{
                                    backgroundColor: activity.status.color,
                                }}
                            />
                            {activity.status.label}
                        </span>
                    )}

                    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
                        {dateRange && (
                            <span className="flex items-center gap-1 text-[11px] text-gray-500">
                                <FontAwesomeIcon
                                    icon={faCalendarDays}
                                    className="h-3 w-3 text-gray-400"
                                />
                                {dateRange.label}
                            </span>
                        )}

                        {activity.location && (
                            <span className="flex items-center gap-1 text-[11px] text-gray-500">
                                <FontAwesomeIcon
                                    icon={faMapPin}
                                    className="h-3 w-3 text-gray-400"
                                />
                                <span className="truncate max-w-[100px]">
                                    {activity.location}
                                </span>
                            </span>
                        )}
                    </div>

                    {activity.price != null && (
                        <p className="mt-2 text-sm font-extrabold text-yambo-green-700">
                            {activity.price.toFixed(2).replace(".", ",")} €
                        </p>
                    )}

                    {subsidized && (
                        <span className="mt-1 inline-flex w-fit items-center gap-1 text-[11px] font-semibold text-yambo-green-600 bg-yambo-green-50 px-2 py-0.5 rounded-full">
                            <FontAwesomeIcon icon={faCoins} className="h-2.5 w-2.5" />
                            {t("public.activitySubsidized")}
                        </span>
                    )}

                    {descriptionPreview && (
                        <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-gray-500">
                            {descriptionPreview}
                            {hasMore ? "…" : ""}
                        </p>
                    )}

                    <div className="mt-auto pt-2">
                        <a
                            href={detailUrl}
                            className="inline-flex items-center gap-1 rounded-full bg-yambo-green-600 px-2.5 py-1 text-[11px] font-bold text-white transition-colors hover:bg-yambo-green-700"
                        >
                            {t("common.details") || "Detalle"}
                            <FontAwesomeIcon
                                icon={faArrowRight}
                                className="h-2.5 w-2.5"
                            />
                        </a>
                    </div>
                </div>
            </article>
        );
    }

    return (
        <article className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden hover:shadow-lg transition-all duration-300 hover-lift group flex flex-row">
            {/* Left: Image thumbnail */}
            {imageSrc ? (
                // Fills the card's full height (9:16 at minimum) so a taller text column leaves no gap below the poster
                <a href={detailUrl} className="relative w-36 sm:w-40 md:w-48 shrink-0 self-stretch overflow-hidden bg-yambo-black">
                    <div className="aspect-[9/16]" aria-hidden="true" />
                    <ResponsiveImage
                        src={imageSrc}
                        alt={activity.name}
                        className="absolute inset-0 w-full h-full object-contain"
                        sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
                        maxWidth={1200}
                    />
                </a>
            ) : (
                <div className="w-36 sm:w-40 md:w-48 shrink-0 bg-yambo-purple-100 flex items-center justify-center p-4">
                    <span className="text-2xl font-bold text-yambo-purple-300 font-display text-center leading-tight">
                        {activity.name.charAt(0)}
                    </span>
                </div>
            )}

            {/* Right: Content */}
            <div className="flex-1 p-3 sm:p-5 md:p-6 flex flex-col min-w-0">
                <a href={detailUrl} className="block mb-1">
                    <h3 className="text-sm sm:text-lg md:text-xl font-bold text-yambo-black group-hover:text-yambo-green-700 transition-colors leading-tight line-clamp-2">
                        {activity.name}
                    </h3>
                </a>

                {activity.status && (
                    <span
                        className="inline-flex items-center gap-1.5 text-sm font-semibold mb-2"
                        style={{ color: activity.status.color }}
                    >
                        <span
                            className="w-2 h-2 rounded-full inline-block"
                            style={{
                                backgroundColor: activity.status.color,
                            }}
                        />
                        {activity.status.label}
                    </span>
                )}

                <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 mb-1">
                    {dateRange && (
                        <span className="flex items-center gap-1.5 text-xs sm:text-sm text-gray-500">
                            <FontAwesomeIcon
                                icon={faCalendarDays}
                                className="w-3.5 h-3.5 text-gray-400"
                            />
                            {dateRange.label}

                            {dateRange.nights > 0 && (
                                <span className="inline-flex items-center gap-1 ml-1 px-2 py-0.5 bg-yambo-purple-50 text-yambo-purple-600 rounded-full text-xs font-semibold">
                                    <FontAwesomeIcon
                                        icon={faMoon}
                                        className="w-2.5 h-2.5"
                                    />
                                    {dateRange.nights}{" "}
                                    {dateRange.nights !== 1
                                        ? t("public.activityNights")
                                        : t("public.activityNight")}
                                </span>
                            )}
                        </span>
                    )}

                    {activity.location && (
                        <span className="flex items-center gap-1.5 text-xs sm:text-sm text-gray-500">
                            <FontAwesomeIcon
                                icon={faMapPin}
                                className="w-3.5 h-3.5 text-gray-400"
                            />
                            {activity.location}
                        </span>
                    )}
                </div>

                {(activity.project || subsidized) && (
                    <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
                        {activity.project && (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-yambo-purple-600 bg-yambo-purple-50 px-2.5 py-1 rounded-full">
                                <FontAwesomeIcon
                                    icon={faTag}
                                    className="w-3 h-3"
                                />
                                {activity.project.name}
                            </span>
                        )}
                        {subsidized && (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-yambo-green-600 bg-yambo-green-50 px-2.5 py-1 rounded-full">
                                <FontAwesomeIcon icon={faCoins} className="w-3 h-3" />
                                {t("public.activitySubsidized")}
                            </span>
                        )}
                    </div>
                )}

                {activity.price != null && (
                    <p className="mb-1.5 text-sm sm:text-base font-extrabold text-yambo-green-700">
                        {activity.price.toFixed(2).replace(".", ",")} €
                    </p>
                )}

                {!expanded && descriptionPreview && (
                    <p className="text-xs sm:text-sm text-gray-500 leading-relaxed line-clamp-2 mb-2">
                        {descriptionPreview}
                        {hasMore ? "…" : ""}
                    </p>
                )}
                {expanded && activity.description && (
                    <div className="mb-3 pt-2 border-t border-gray-100">
                        <div className="text-gray-600 text-xs sm:text-sm leading-relaxed whitespace-pre-line">
                            {activity.description}
                        </div>
                    </div>
                )}

                {/* Spacer + Footer */}
                {/* Wraps in narrow cards so the manager name and the buttons never overlap or overflow */}
                <div className="mt-auto flex flex-wrap items-center gap-2 pt-2">
                    {activity.manager ? (
                        <div className="flex min-w-[8rem] flex-1 items-center gap-2">
                            {activity.manager.photo ? (
                                <ResponsiveImage
                                    src={activity.manager.photo}
                                    alt={activity.manager.name}
                                    className="h-9 w-9 shrink-0 rounded-full object-cover object-[50%_30%] ring-2 ring-yambo-green-100 shadow-sm"
                                    sizes="36px"
                                    maxWidth={160}
                                />
                            ) : (
                                // Sin foto: mismo elefante de Yambo que en StaffCard (no el disco de inicial)
                                <div className="h-9 w-9 shrink-0 overflow-hidden rounded-full ring-2 ring-yambo-green-100 shadow-sm">
                                    <ElephantAvatar
                                        seed={activity.manager.id ?? activity.manager.name ?? activity.id}
                                        title={activity.manager.name}
                                        className="h-full w-full"
                                    />
                                </div>
                            )}

                            <span className="min-w-0 truncate text-xs text-gray-500">
                                {activity.manager.name}
                            </span>
                        </div>
                    ) : (
                        <div className="flex-1" />
                    )}

                    <div className="flex flex-wrap items-center gap-2">
                        {activity.description && (
                            <span
                                onClick={onToggle}
                                onKeyDown={(e) => {
                                    if (
                                        e.key === "Enter" ||
                                        e.key === " "
                                    ) {
                                        e.preventDefault();
                                        onToggle();
                                    }
                                }}
                                role="button"
                                tabIndex={0}
                                className="flex items-center gap-1 text-xs font-semibold text-gray-500 bg-gray-100 hover:bg-yambo-green-50 hover:text-yambo-green-600 px-2.5 py-1 rounded-full cursor-pointer transition-colors whitespace-nowrap"
                            >
                                {expanded
                                    ? t("common.close")
                                    : t("common.showMore")}
                                <FontAwesomeIcon
                                    icon={faChevronDown}
                                    className={`w-3 h-3 transition-transform duration-300 ${
                                        expanded ? "rotate-180" : ""
                                    }`}
                                />
                            </span>
                        )}

                        <a
                            href={detailUrl}
                            className="inline-flex items-center gap-1 text-xs font-bold text-white bg-yambo-green-600 hover:bg-yambo-green-700 px-3 py-1.5 rounded-full transition-colors whitespace-nowrap"
                        >
                            {t("common.details")}
                            <FontAwesomeIcon
                                icon={faArrowRight}
                                className="w-3 h-3"
                            />
                        </a>
                    </div>
                </div>
            </div>
        </article>
    );
}