package es.yambo_alco.web.service;

import es.yambo_alco.web.model.IndexNowQueueItem;
import es.yambo_alco.web.repository.IndexNowQueueRepository;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.io.IOException;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.Flow;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@SuppressWarnings("unchecked")
class IndexNowServiceTest {

    private static final String SITE = "https://yambo.cabrasky.net";
    private static final String KEY = "abcdef12345678";

    private HttpClient httpClient;
    private SettingsService settingsService;
    private IndexNowQueueRepository queueRepository;
    private IndexNowService indexNowService;

    @BeforeEach
    void setUp() {
        httpClient = mock(HttpClient.class);
        settingsService = mock(SettingsService.class);
        queueRepository = mock(IndexNowQueueRepository.class);
        when(settingsService.isIndexNowEnabled()).thenReturn(true);
        when(settingsService.getIndexNowKey()).thenReturn(KEY);
        when(settingsService.getDomain()).thenReturn(SITE + "/");
        indexNowService = new IndexNowService(settingsService, queueRepository, httpClient);
    }

    @AfterEach
    void tearDown() {
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.clearSynchronization();
        }
    }

    // ── Cuándo está activo ──

    @Test
    void getInactiveReason_EnabledWithKeyOnThePublicSite_ShouldBeActive() {
        assertNull(indexNowService.getInactiveReason());
        assertEquals(Optional.of(KEY), indexNowService.getVerificationKey());
    }

    @Test
    void getInactiveReason_Disabled_ShouldSayDisabled() {
        when(settingsService.isIndexNowEnabled()).thenReturn(false);
        assertEquals(IndexNowService.InactiveReason.DISABLED, indexNowService.getInactiveReason());
        assertEquals(Optional.empty(), indexNowService.getVerificationKey());
    }

    @Test
    void getInactiveReason_WithoutValidKey_ShouldSayNoKey() {
        when(settingsService.getIndexNowKey()).thenReturn("");
        assertEquals(IndexNowService.InactiveReason.NO_KEY, indexNowService.getInactiveReason());
    }

    @Test
    void isPublicSite_ShouldExcludeHttpLocalAndTestDomains() {
        assertTrue(IndexNowService.isPublicSite("https://yambo.cabrasky.net"));
        assertFalse(IndexNowService.isPublicSite("http://yambo.cabrasky.net"));
        assertFalse(IndexNowService.isPublicSite("http://localhost"));
        assertFalse(IndexNowService.isPublicSite("https://localhost:8443"));
        assertFalse(IndexNowService.isPublicSite("https://dev.yambo.cabrasky.net"));
        assertFalse(IndexNowService.isPublicSite("https://staging.example.org"));
        assertFalse(IndexNowService.isPublicSite("https://yambo.test"));
        assertFalse(IndexNowService.isPublicSite("no es una url"));
    }

    // ── Encolar ──

    @Test
    void notifyChanged_WithoutTransaction_ShouldEnqueueOldNewAndListing() {
        indexNowService.notifyChanged("/actividades", "/actividades/viejo", "/actividades/nuevo");

        verify(queueRepository).enqueue(eq(SITE + "/actividades/viejo"), any());
        verify(queueRepository).enqueue(eq(SITE + "/actividades/nuevo"), any());
        verify(queueRepository).enqueue(eq(SITE + "/actividades"), any());
        verifyNoMoreInteractions(queueRepository);
    }

    @Test
    void notifyChanged_SamePathBeforeAndAfter_ShouldEnqueueItOnce() {
        indexNowService.notifyChanged("/anuncios", "/anuncios/a", "/anuncios/a");

        verify(queueRepository, times(1)).enqueue(eq(SITE + "/anuncios/a"), any());
    }

    @Test
    void notifyChanged_PrivateBeforeAndAfter_ShouldDoNothing() {
        indexNowService.notifyChanged("/actividades", null, null);

        verifyNoInteractions(queueRepository);
    }

    @Test
    void notifyChanged_WhenInactive_ShouldDoNothing() {
        when(settingsService.getDomain()).thenReturn("https://dev.yambo.cabrasky.net");

        indexNowService.notifyChanged("/actividades", null, "/actividades/a");

        verifyNoInteractions(queueRepository);
    }

    @Test
    void notifyChanged_InsideTransaction_ShouldWaitForTheCommit() {
        TransactionSynchronizationManager.initSynchronization();

        indexNowService.notifyChanged("/proyectos", "/proyectos/p", null);

        verifyNoInteractions(queueRepository);
        TransactionSynchronizationManager.getSynchronizations().forEach(TransactionSynchronization::afterCommit);
        verify(queueRepository).enqueue(eq(SITE + "/proyectos/p"), any());
        verify(queueRepository).enqueue(eq(SITE + "/proyectos"), any());
    }

    @Test
    void notifyChanged_QueueFailure_ShouldNotPropagate() {
        doThrow(new RuntimeException("db caída")).when(queueRepository).enqueue(anyString(), any());

        assertDoesNotThrow(() -> indexNowService.notifyChanged("/proyectos", null, "/proyectos/p"));
    }

    // ── Enviar ──

    @Test
    void flush_Accepted_ShouldSendTheBatchAndEmptyIt() throws Exception {
        List<String> batch = List.of(SITE + "/actividades/a", SITE + "/actividades");
        when(queueRepository.claim(any(), any(), anyInt())).thenReturn(batch);
        respondWith(202);

        indexNowService.flush();

        ArgumentCaptor<HttpRequest> request = ArgumentCaptor.forClass(HttpRequest.class);
        verify(httpClient).send(request.capture(), any(HttpResponse.BodyHandler.class));
        assertEquals(IndexNowService.ENDPOINT, request.getValue().uri().toString());
        String body = bodyOf(request.getValue());
        assertTrue(body.contains("\"host\":\"yambo.cabrasky.net\""), body);
        assertTrue(body.contains("\"key\":\"" + KEY + "\""), body);
        assertTrue(body.contains("\"keyLocation\":\"" + SITE + "/indexnow-key.txt\""), body);
        assertTrue(body.contains("\"urlList\":[\"" + SITE + "/actividades/a\",\"" + SITE + "/actividades\"]"), body);
        verify(queueRepository).deleteAllById(batch);
    }

    @Test
    void flush_EmptyQueue_ShouldNotCallIndexNow() throws Exception {
        when(queueRepository.claim(any(), any(), anyInt())).thenReturn(List.of());

        indexNowService.flush();

        verify(httpClient, never()).send(any(), any());
    }

    @Test
    void flush_WhenInactive_ShouldNotTouchTheQueue() {
        when(settingsService.isIndexNowEnabled()).thenReturn(false);

        indexNowService.flush();

        verifyNoInteractions(queueRepository);
    }

    @Test
    void flush_ServerError_ShouldRetryWithBackoff() throws Exception {
        IndexNowQueueItem item = IndexNowQueueItem.builder().url(SITE + "/a").attempts(1).build();
        when(queueRepository.claim(any(), any(), anyInt())).thenReturn(List.of(item.getUrl()));
        when(queueRepository.findAllById(List.of(item.getUrl()))).thenReturn(List.of(item));
        respondWith(503);

        LocalDateTime before = LocalDateTime.now();
        indexNowService.flush();

        assertEquals(2, item.getAttempts());
        assertFalse(item.getNextAttemptAt().isBefore(before.plusMinutes(2)));
        verify(queueRepository).save(item);
        verify(queueRepository, never()).deleteAllById(any());
    }

    @Test
    void flush_NoResponse_ShouldRetry() throws Exception {
        IndexNowQueueItem item = IndexNowQueueItem.builder().url(SITE + "/a").attempts(0).build();
        when(queueRepository.claim(any(), any(), anyInt())).thenReturn(List.of(item.getUrl()));
        when(queueRepository.findAllById(any())).thenReturn(List.of(item));
        when(httpClient.send(any(), any())).thenThrow(new IOException("timeout"));

        indexNowService.flush();

        assertEquals(1, item.getAttempts());
        verify(queueRepository).save(item);
    }

    @Test
    void flush_TooManyAttempts_ShouldDropTheUrl() throws Exception {
        IndexNowQueueItem item = IndexNowQueueItem.builder().url(SITE + "/a")
                .attempts(IndexNowService.MAX_ATTEMPTS - 1).build();
        when(queueRepository.claim(any(), any(), anyInt())).thenReturn(List.of(item.getUrl()));
        when(queueRepository.findAllById(any())).thenReturn(List.of(item));
        respondWith(429);

        indexNowService.flush();

        verify(queueRepository).delete(item);
        verify(queueRepository, never()).save(any());
    }

    @Test
    void flush_Rejected_ShouldNotRetry() throws Exception {
        List<String> batch = List.of(SITE + "/a");
        when(queueRepository.claim(any(), any(), anyInt())).thenReturn(batch);
        respondWith(403);

        indexNowService.flush();

        verify(queueRepository).deleteAllById(batch);
        verify(queueRepository, never()).save(any());
    }

    private void respondWith(int status) throws Exception {
        HttpResponse<Void> response = mock(HttpResponse.class);
        when(response.statusCode()).thenReturn(status);
        when(httpClient.send(any(HttpRequest.class), any(HttpResponse.BodyHandler.class))).thenReturn(response);
    }

    /** Lee el cuerpo de la petición (el BodyPublisher no da acceso directo). */
    private static String bodyOf(HttpRequest request) {
        List<ByteBuffer> chunks = new ArrayList<>();
        request.bodyPublisher().orElseThrow().subscribe(new Flow.Subscriber<>() {
            @Override public void onSubscribe(Flow.Subscription s) { s.request(Long.MAX_VALUE); }
            @Override public void onNext(ByteBuffer item) { chunks.add(item); }
            @Override public void onError(Throwable throwable) { }
            @Override public void onComplete() { }
        });
        StringBuilder body = new StringBuilder();
        chunks.forEach(chunk -> body.append(StandardCharsets.UTF_8.decode(chunk)));
        return body.toString();
    }
}
