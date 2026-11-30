package es.yambo_alco.web.util;

import es.yambo_alco.web.model.Activity;
import es.yambo_alco.web.model.LegalPage;
import es.yambo_alco.web.model.Notice;
import es.yambo_alco.web.model.Project;
import es.yambo_alco.web.model.Subsidy;
import es.yambo_alco.web.model.enums.SubsidyStatus;
import org.junit.jupiter.api.Test;

import java.time.LocalDateTime;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

class PublicPathsTest {

    @Test
    void project_ShouldUseTheSlugOrTheId() {
        assertThat(PublicPaths.project(Project.builder().id("PRJ00001").slug("campamentos").build()))
                .isEqualTo("/proyectos/campamentos");
        assertThat(PublicPaths.project(Project.builder().id("PRJ00001").build()))
                .isEqualTo("/proyectos/PRJ00001");
    }

    @Test
    void activity_OnlyWhenPublic() {
        assertThat(PublicPaths.activity(Activity.builder().id("ACT00001").slug("ruta").isPublic(true).build()))
                .isEqualTo("/actividades/ruta");
        assertThat(PublicPaths.activity(Activity.builder().id("ACT00001").slug("ruta").isPublic(false).build()))
                .isNull();
    }

    @Test
    void notice_OnlyWhenPublicAndNotExpired() {
        assertThat(PublicPaths.notice(Notice.builder().id("N0000001").slug("aviso").isPublic(true).build()))
                .isEqualTo("/anuncios/aviso");
        assertThat(PublicPaths.notice(Notice.builder().id("N0000001").slug("aviso").isPublic(true)
                .expiresAt(LocalDateTime.now().minusDays(1)).build()))
                .isNull();
        assertThat(PublicPaths.notice(Notice.builder().id("N0000001").slug("aviso").isPublic(false).build()))
                .isNull();
    }

    @Test
    void subsidy_OnlyWhenPublished() {
        Subsidy subsidy = new Subsidy();
        subsidy.setId(UUID.fromString("00000000-0000-0000-0000-000000000001"));
        subsidy.setStatus(SubsidyStatus.PUBLISHED);
        assertThat(PublicPaths.subsidy(subsidy)).isEqualTo("/subvenciones/00000000-0000-0000-0000-000000000001");

        subsidy.setSlug("ayuda-2026");
        assertThat(PublicPaths.subsidy(subsidy)).isEqualTo("/subvenciones/ayuda-2026");

        subsidy.setStatus(SubsidyStatus.DRAFT);
        assertThat(PublicPaths.subsidy(subsidy)).isNull();
    }

    @Test
    void legalPage_OnlyWhenPublished() {
        assertThat(PublicPaths.legalPage(LegalPage.builder().id("privacidad").published(true).build()))
                .isEqualTo("/legal/privacidad");
        assertThat(PublicPaths.legalPage(LegalPage.builder().id("privacidad").published(false).build()))
                .isNull();
    }
}
