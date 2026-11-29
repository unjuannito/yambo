package es.yambo_alco.web.controller;

import es.yambo_alco.web.config.TestSecurityConfig;
import es.yambo_alco.web.model.Subsidy;
import es.yambo_alco.web.model.SubsidyLogo;
import es.yambo_alco.web.model.enums.SubsidyStatus;
import es.yambo_alco.web.service.SubsidyLogoService;
import es.yambo_alco.web.service.SubsidyService;
import es.yambo_alco.web.util.PermissionCheckService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.math.BigDecimal;
import java.util.UUID;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest({AdminSubsidyController.class, PublicSubsidyController.class})
@Import(TestSecurityConfig.class)
class SubsidyControllerTest {

    @Autowired
    private MockMvc mvc;

    @MockitoBean
    private SubsidyService subsidyService;

    @MockitoBean
    private SubsidyLogoService subsidyLogoService;

    @MockitoBean
    private PermissionCheckService permissionCheckService;

    private static final String VALID_BODY = """
            {"title":"Ayuda","year":2026,"funder":"Ayuntamiento","amount":100.00,
             "description":"Actividades","status":"DRAFT","projectIds":["BARRIO01"]%s}
            """;

    @Test
    void publicListAcceptsYearWithoutLogin() throws Exception {
        mvc.perform(get("/public/subsidies").param("year", "2025"))
                .andExpect(status().isOk());
        verify(subsidyService).getPublished(2025);
    }

    @Test
    void publicDetailKeepsTheApiShape() throws Exception {
        Subsidy subsidy = Subsidy.builder()
                .id(UUID.randomUUID()).slug("ayuda-2026").title("Ayuda").awardYear(2026).funder("Ayuntamiento")
                .amount(new BigDecimal("100.00")).description("Actividades").status(SubsidyStatus.PUBLISHED)
                .build();
        when(subsidyService.getPublishedByIdOrSlug("ayuda-2026")).thenReturn(subsidy);

        mvc.perform(get("/public/subsidies/ayuda-2026"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.slug").value("ayuda-2026"))
                .andExpect(jsonPath("$.year").value(2026))
                .andExpect(jsonPath("$.status").value("PUBLISHED"))
                .andExpect(jsonPath("$.projectIds").isArray())
                .andExpect(jsonPath("$.logos").isArray())
                .andExpect(jsonPath("$.activities").isArray());
    }

    @Test
    @WithMockUser
    void adminListRequiresSettingsReadPermission() throws Exception {
        mvc.perform(get("/admin/subsidies")).andExpect(status().isForbidden());
        verify(permissionCheckService).hasPermission("settings", "read");
        verifyNoInteractions(subsidyService);
    }

    @Test
    @WithMockUser
    void createRejectsMissingFields() throws Exception {
        when(permissionCheckService.hasPermission("settings", "create")).thenReturn(true);
        mvc.perform(post("/admin/subsidies").contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isBadRequest());
        verifyNoInteractions(subsidyService);
    }

    @Test
    @WithMockUser
    void createRejectsTheSameActivityTwice() throws Exception {
        when(permissionCheckService.hasPermission("settings", "create")).thenReturn(true);
        String activities = """
                ,"activities":[{"activityId":"ACT00001","amount":10},{"activityId":"ACT00001","amount":20}]""";
        mvc.perform(post("/admin/subsidies").contentType(MediaType.APPLICATION_JSON)
                        .content(VALID_BODY.formatted(activities)))
                .andExpect(status().isBadRequest());
        verifyNoInteractions(subsidyService);
    }

    @Test
    @WithMockUser
    void updateWithoutActivitiesKeepsTheCurrentSplit() throws Exception {
        when(permissionCheckService.hasPermission("settings", "update")).thenReturn(true);
        UUID id = UUID.randomUUID();
        when(subsidyService.update(eq(id), any(), any(Integer.class), any(), any(), any(), any(), any(), any(), any()))
                .thenReturn(Subsidy.builder().id(id).status(SubsidyStatus.DRAFT).build());

        mvc.perform(put("/admin/subsidies/" + id).contentType(MediaType.APPLICATION_JSON)
                        .content(VALID_BODY.formatted("")))
                .andExpect(status().isOk());
        verify(subsidyService).update(eq(id), eq("Ayuda"), eq(2026), eq("Ayuntamiento"), any(),
                eq("Actividades"), eq(SubsidyStatus.DRAFT), any(), isNull(), isNull());
    }

    @Test
    @WithMockUser
    void createLogoTakesAnUploadedImageUrl() throws Exception {
        when(permissionCheckService.hasPermission("settings", "update")).thenReturn(true);
        when(subsidyLogoService.create("Ayuntamiento", "/uploads/logo_abc.png"))
                .thenReturn(SubsidyLogo.builder().id(UUID.randomUUID()).alt("Ayuntamiento")
                        .imageUrl("/uploads/logo_abc.png").build());

        mvc.perform(post("/admin/subsidy-logos").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"alt\":\"Ayuntamiento\",\"imageUrl\":\"/uploads/logo_abc.png\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.imageUrl").value("/uploads/logo_abc.png"));
    }
}
