package es.yambo_alco.web.repository;

import es.yambo_alco.web.model.IndexNowQueueItem;
import jakarta.persistence.LockModeType;
import jakarta.persistence.QueryHint;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.jpa.repository.QueryHints;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;

@Repository
public interface IndexNowQueueRepository extends JpaRepository<IndexNowQueueItem, String> {

    /**
     * Encola la URL si no está ya pendiente. Transacción propia: se llama después de
     * confirmar la transacción que cambió la página.
     */
    @Modifying
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    @Query(value = "INSERT INTO indexnow_queue (url, attempts, next_attempt_at, created_at) "
            + "VALUES (:url, 0, :now, :now) ON CONFLICT (url) DO NOTHING", nativeQuery = true)
    void enqueue(@Param("url") String url, @Param("now") LocalDateTime now);

    /**
     * URLs que ya toca enviar, bloqueadas hasta el final de la transacción. Las que está
     * cogiendo otra réplica se saltan (SKIP LOCKED, timeout -2) en vez de esperar.
     */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @QueryHints(@QueryHint(name = "jakarta.persistence.lock.timeout", value = "-2"))
    @Query("SELECT q FROM IndexNowQueueItem q WHERE q.nextAttemptAt <= :now ORDER BY q.createdAt")
    List<IndexNowQueueItem> findDueForUpdate(@Param("now") LocalDateTime now, Pageable pageable);

    /**
     * Coge hasta {@code limit} URLs pendientes y las aparta hasta {@code leasedUntil}, para
     * que ninguna otra réplica las envíe a la vez. Si el envío no llega a terminar, vuelven
     * a estar pendientes cuando pasa ese plazo.
     */
    @Transactional
    default List<String> claim(LocalDateTime now, LocalDateTime leasedUntil, int limit) {
        List<IndexNowQueueItem> due = findDueForUpdate(now, PageRequest.of(0, limit));
        due.forEach(item -> item.setNextAttemptAt(leasedUntil));
        return due.stream().map(IndexNowQueueItem::getUrl).toList();
    }
}
