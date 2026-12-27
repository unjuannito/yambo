import { useTranslation } from "react-i18next";
import type { RoleAccess } from "~/services/familyProductService";
import type { Project } from "~/services/projectService";

const ROLES = ["MONITOR", "COORDINATOR", "PARENT"] as const;

interface RoleAccessFieldsProps {
    projectIds: string[];
    projects: Project[];
    value: RoleAccess[];
    onChange: (value: RoleAccess[]) => void;
}

/** Roles con acceso a una colección, por proyecto. No pinta nada si no hay proyectos. */
export function RoleAccessFields({ projectIds, projects, value, onChange }: RoleAccessFieldsProps) {
    const { t } = useTranslation();

    if (projectIds.length === 0) return null;

    const roleLabels: Record<string, string> = {
        MONITOR: t("merch.roleMonitor"),
        COORDINATOR: t("merch.roleCoordinator"),
        PARENT: t("merch.roleParent"),
    };

    return (
        <div className="border border-gray-200 rounded-lg p-4 bg-gray-50">
            <span className="block text-sm font-medium text-gray-600 mb-3">
                {t("merch.roleAccessLabel")}
            </span>
            <div className="space-y-3">
                {projectIds.map((pid) => {
                    const projectName = projects.find((p) => p.id === pid)?.name || pid;
                    return (
                        <div key={pid} className="bg-white border border-gray-200 rounded p-3">
                            <div className="font-medium text-sm text-gray-700 mb-2">{projectName}</div>
                            <div className="flex flex-wrap gap-3">
                                {ROLES.map((role) => {
                                    const isChecked = value.some((ra) => ra.projectId === pid && ra.role === role);
                                    return (
                                        <label key={role} className="flex items-center gap-1.5 text-sm cursor-pointer">
                                            <input
                                                type="checkbox"
                                                checked={isChecked}
                                                onChange={() => {
                                                    const filtered = value.filter(
                                                        (ra) => !(ra.projectId === pid && ra.role === role)
                                                    );
                                                    onChange(isChecked ? filtered : [...filtered, { projectId: pid, role }]);
                                                }}
                                                className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                                            />
                                            {roleLabels[role] || role}
                                        </label>
                                    );
                                })}
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}
