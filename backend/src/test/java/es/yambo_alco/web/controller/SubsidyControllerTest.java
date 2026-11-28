package es.yambo_alco.web.controller;

import es.yambo_alco.web.config.TestSecurityConfig;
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

import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(SubsidyController.class)
@Import(TestSecurityConfig.class)
class SubsidyControllerTest {
    @Autowired private MockMvc mvc;
    @MockitoBean private SubsidyService service;
    @MockitoBean private PermissionCheckService permissionCheckService;

    @Test
    void publicListAcceptsYearWithoutLogin() throws Exception {
        mvc.perform(get("/public/subsidies").param("year", "2025"))
                .andExpect(status().isOk());
        verify(service).listPublished(2025);
    }

    @Test
    @WithMockUser
    void adminListRequiresSettingsReadPermission() throws Exception {
        mvc.perform(get("/admin/subsidies")).andExpect(status().isForbidden());
        verify(permissionCheckService).hasPermission("settings", "read");
        verifyNoInteractions(service);
    }

    @Test
    @WithMockUser
    void createRejectsMissingFields() throws Exception {
        when(permissionCheckService.hasPermission("settings", "create")).thenReturn(true);
        mvc.perform(post("/admin/subsidies").contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isBadRequest());
        verifyNoInteractions(service);
    }
}
