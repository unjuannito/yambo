package es.yambo_alco.web.model;

import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import lombok.ToString;

import java.math.BigDecimal;

/** Part of a subsidy's total amount that funds one activity of its projects. */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@Embeddable
public class SubsidyActivity {

    @ToString.Exclude
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "activity_id", nullable = false)
    private Activity activity;

    @Column(nullable = false, precision = 14, scale = 2)
    private BigDecimal amount;
}
