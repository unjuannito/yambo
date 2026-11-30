package es.yambo_alco.web.service;

import es.yambo_alco.web.model.EmailCommonElement;
import es.yambo_alco.web.repository.EmailCommonElementRepository;
import org.jsoup.Jsoup;
import org.junit.jupiter.api.Test;
import org.springframework.scheduling.concurrent.ThreadPoolTaskExecutor;
import java.util.Map;
import java.util.Optional;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.*;

class EmailComponentResolverTest {
    @Test
    void usesCurrentDefinitionsWhilePreservingInstanceBindingsInAutomaticAndCampaignDelivery() {
        var repository = mock(EmailCommonElementRepository.class);
        when(repository.findByKey(anyString())).thenReturn(Optional.empty());
        when(repository.findByKey("firma")).thenReturn(Optional.of(EmailCommonElement.builder()
                .key("firma").html("<h2 th:text='${title}'>Nuevo diseño</h2>").build()));
        var settings = mock(SettingsService.class);
        when(settings.getOrganizationName()).thenReturn("Yambo");
        when(settings.getDomain()).thenReturn("https://yambo.example");
        var executor = new ThreadPoolTaskExecutor(); executor.setCorePoolSize(1); executor.initialize();
        try {
            var renderer = new EmailRenderer(settings, new ThymeleafEmailEngine(executor), repository);
            String source = "<section data-ee-component='firma' th:with=\"title='Mi título'\"><h1>Diseño antiguo</h1></section>";
            String automatic = renderer.renderBody("invitation", source, Map.of("title", "Global"));
            assertNotNull(automatic);
            assertEquals("Mi título", Jsoup.parse(automatic).select("h2").text());
            assertFalse(automatic.contains("Diseño antiguo"));
            String campaign = renderer.renderCampaignBody(source, Map.of("title", "Global"));
            assertEquals("Mi título", Jsoup.parse(campaign).select("h2").text());
        } finally { executor.shutdown(); }
    }

    @Test
    void retainsFallbackForDeletedComponentsAndBoundsReferenceCycles() {
        var repository = mock(EmailCommonElementRepository.class);
        when(repository.findByKey(anyString())).thenReturn(Optional.empty());
        String missing = new EmailComponentResolver(repository).resolve("<div data-ee-component='borrado'><p>Respaldo</p></div>");
        assertTrue(missing.contains("Respaldo"));
        when(repository.findByKey("ciclo")).thenReturn(Optional.of(EmailCommonElement.builder().key("ciclo")
                .html("<div data-ee-component='ciclo'><p>Fin del respaldo</p></div>").build()));
        String cycle = new EmailComponentResolver(repository).resolve("<div data-ee-component='ciclo'>Anterior</div>");
        assertEquals(2, Jsoup.parse(cycle).select("[data-ee-component]").size());
        assertTrue(cycle.contains("Fin del respaldo"));
        verify(repository, times(1)).findByKey("ciclo");
    }
}
