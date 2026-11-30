package es.yambo_alco.web.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import es.yambo_alco.web.model.IndexNowQueueItem;
import es.yambo_alco.web.repository.IndexNowQueueRepository;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.regex.Pattern;

/**
 * Avisa a IndexNow (Bing y los demás buscadores que lo usan) de las URLs públicas que
 * cambian (issue #139). Google no usa IndexNow: para Google están el sitemap y Search Console.
 * <p>
 * Los servicios llaman a {@link #notifyChanged} al crear, editar o borrar contenido público.
 * Las URLs se guardan en la cola ({@code indexnow_queue}) cuando se confirma la transacción,
 * sin repetidas, y {@link #flush()} las envía por lotes. Un fallo transitorio (sin respuesta,
 * 429 o 5xx) se reintenta con espera creciente; otro 4xx (clave no verificada…) no.
 * <p>
 * Solo funciona activado, con clave y en la web pública: el dominio de la aplicación
 * ({@code app.domain}) en HTTPS y que no sea local ni de pruebas.
 */
@Slf4j
@Service
public class IndexNowService {

    public static final String KEY_FILE_PATH = "/indexnow-key.txt";
    static final String ENDPOINT = "https://api.indexnow.org/indexnow";
    static final int MAX_ATTEMPTS = 5;
    /** Máximo de URLs por petición que admite IndexNow. */
    static final int BATCH_SIZE = 10_000;
    /** Mientras se envía un lote, ninguna otra réplica lo coge. */
    static final Duration LEASE = Duration.ofMinutes(5);

    private static final Pattern VALID_KEY = Pattern.compile("[a-zA-Z0-9-]{8,128}");
    private static final Pattern TEST_HOST = Pattern.compile(
            "^(localhost|127\\.\\d+\\.\\d+\\.\\d+|(dev|staging|test|preview)\\..*|.*\\.(local|localhost|test))$");

    /** Por qué no se avisa a los buscadores; lo muestra la pestaña de Configuración. */
    public enum InactiveReason { DISABLED, NO_KEY, NOT_PUBLIC_SITE }

    private final SettingsService settingsService;
    private final IndexNowQueueRepository queueRepository;
    private final HttpClient httpClient;
    private final ObjectMapper objectMapper = new ObjectMapper();

    @Autowired
    public IndexNowService(SettingsService settingsService, IndexNowQueueRepository queueRepository) {
        this(settingsService, queueRepository, HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(10))
                .build());
    }

    // Constructor for testing with injectable HttpClient
    IndexNowService(SettingsService settingsService, IndexNowQueueRepository queueRepository, HttpClient httpClient) {
        this.settingsService = settingsService;
        this.queueRepository = queueRepository;
        this.httpClient = httpClient;
    }

    /** {@code null} si está activo. */
    public InactiveReason getInactiveReason() {
        if (!settingsService.isIndexNowEnabled()) {
            return InactiveReason.DISABLED;
        }
        if (!VALID_KEY.matcher(settingsService.getIndexNowKey()).matches()) {
            return InactiveReason.NO_KEY;
        }
        if (!isPublicSite(settingsService.getDomain())) {
            return InactiveReason.NOT_PUBLIC_SITE;
        }
        return null;
    }

    public boolean isActive() {
        return getInactiveReason() == null;
    }

    /** La clave que se publica en {@link #KEY_FILE_PATH}; vacío si IndexNow no está activo. */
    public Optional<String> getVerificationKey() {
        return isActive() ? Optional.of(settingsService.getIndexNowKey()) : Optional.empty();
    }

    /**
     * Avisa de un cambio en una página pública. Las rutas son {@code null} cuando la página
     * no es pública: {@code oldPath} es la URL que tenía antes del cambio (para avisar
     * también al retirarla o al cambiar de slug) y {@code newPath} la de después. Si alguna
     * de las dos es pública, se avisa también del listado donde aparece.
     */
    public void notifyChanged(String listingPath, String oldPath, String newPath) {
        if (oldPath == null && newPath == null) {
            return;
        }
        if (!isActive()) {
            return;
        }
        String siteUrl = siteUrl();
        Set<String> urls = new LinkedHashSet<>();
        for (String path : new String[]{oldPath, newPath, listingPath}) {
            if (path != null) {
                urls.add(siteUrl + path);
            }
        }
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            // Solo si el cambio se guarda de verdad
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    enqueue(urls);
                }
            });
        } else {
            enqueue(urls);
        }
    }

    private void enqueue(Set<String> urls) {
        LocalDateTime now = LocalDateTime.now();
        try {
            urls.forEach(url -> queueRepository.enqueue(url, now));
        } catch (RuntimeException e) {
            // El cambio ya está guardado: perder un aviso no debe romper la petición
            log.warn("IndexNow: no se pudieron encolar {}: {}", urls, e.getMessage());
        }
    }

    /** Envía lo pendiente de la cola. */
    @Scheduled(initialDelay = 60_000, fixedDelay = 60_000)
    public void flush() {
        if (!isActive()) {
            return;
        }
        LocalDateTime now = LocalDateTime.now();
        List<String> batch = queueRepository.claim(now, now.plus(LEASE), BATCH_SIZE);
        if (batch.isEmpty()) {
            return;
        }

        int status;
        try {
            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create(ENDPOINT))
                    .header("Content-Type", "application/json; charset=utf-8")
                    .POST(HttpRequest.BodyPublishers.ofString(body(batch)))
                    .timeout(Duration.ofSeconds(20))
                    .build();
            status = httpClient.send(request, HttpResponse.BodyHandlers.discarding()).statusCode();
        } catch (IOException e) {
            log.warn("IndexNow sin respuesta ({} URL); se reintentará: {}", batch.size(), e.getMessage());
            retryLater(batch);
            return;
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            retryLater(batch);
            return;
        }

        if (status == 200 || status == 202) {
            log.info("IndexNow: {} URL avisadas", batch.size());
            queueRepository.deleteAllById(batch);
        } else if (status == 429 || status >= 500) {
            log.warn("IndexNow respondió {}; se reintentará", status);
            retryLater(batch);
        } else {
            // 400, 403 (clave no verificada), 422 (URL de otro dominio)… reintentar no lo arregla
            log.error("IndexNow rechazó {} URL con {}; revisa la clave y {}", batch.size(), status, KEY_FILE_PATH);
            queueRepository.deleteAllById(batch);
        }
    }

    private void retryLater(List<String> batch) {
        LocalDateTime now = LocalDateTime.now();
        for (IndexNowQueueItem item : queueRepository.findAllById(batch)) {
            int attempts = item.getAttempts() + 1;
            if (attempts >= MAX_ATTEMPTS) {
                log.error("IndexNow: se descarta {} tras {} intentos", item.getUrl(), attempts);
                queueRepository.delete(item);
            } else {
                item.setAttempts(attempts);
                // 1, 2, 4, 8 minutos entre intentos
                item.setNextAttemptAt(now.plusMinutes(1L << (attempts - 1)));
                queueRepository.save(item);
            }
        }
    }

    private String body(List<String> urls) {
        String siteUrl = siteUrl();
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("host", URI.create(siteUrl).getHost());
        payload.put("key", settingsService.getIndexNowKey());
        payload.put("keyLocation", siteUrl + KEY_FILE_PATH);
        payload.put("urlList", urls);
        try {
            return objectMapper.writeValueAsString(payload);
        } catch (JsonProcessingException e) {
            throw new IllegalStateException(e);
        }
    }

    private String siteUrl() {
        return settingsService.getDomain().replaceAll("/+$", "");
    }

    /** HTTPS y un dominio que no es local ni de pruebas (dev., staging., *.test…). */
    static boolean isPublicSite(String domain) {
        try {
            URI uri = URI.create(domain.trim());
            String host = uri.getHost();
            return "https".equalsIgnoreCase(uri.getScheme())
                    && host != null
                    && !TEST_HOST.matcher(host.toLowerCase(Locale.ROOT)).matches();
        } catch (IllegalArgumentException e) {
            return false;
        }
    }
}
