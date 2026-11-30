package es.yambo_alco.web.util;

import es.yambo_alco.web.model.Activity;
import es.yambo_alco.web.model.LegalPage;
import es.yambo_alco.web.model.Notice;
import es.yambo_alco.web.model.Project;
import es.yambo_alco.web.model.Subsidy;
import es.yambo_alco.web.model.enums.SubsidyStatus;

/**
 * Rutas de la web pública, iguales que las del frontend ({@code utils/publicPaths.ts}):
 * con el slug si lo hay, si no con el id. {@code null} cuando el contenido no es público.
 */
public final class PublicPaths {

    public static final String PROJECTS = "/proyectos";
    public static final String ACTIVITIES = "/actividades";
    public static final String NOTICES = "/anuncios";
    public static final String SUBSIDIES = "/subvenciones";

    private PublicPaths() {
    }

    public static String project(Project project) {
        return PROJECTS + "/" + slugOrId(project.getSlug(), project.getId());
    }

    public static String activity(Activity activity) {
        return activity.isPublic() ? ACTIVITIES + "/" + slugOrId(activity.getSlug(), activity.getId()) : null;
    }

    public static String notice(Notice notice) {
        return notice.isPublic() && !notice.isExpired()
                ? NOTICES + "/" + slugOrId(notice.getSlug(), notice.getId())
                : null;
    }

    public static String subsidy(Subsidy subsidy) {
        return subsidy.getStatus() == SubsidyStatus.PUBLISHED
                ? SUBSIDIES + "/" + slugOrId(subsidy.getSlug(), String.valueOf(subsidy.getId()))
                : null;
    }

    public static String legalPage(LegalPage page) {
        return page.isPublished() ? "/legal/" + page.getId() : null;
    }

    private static String slugOrId(String slug, String id) {
        return slug != null && !slug.isBlank() ? slug : id;
    }
}
