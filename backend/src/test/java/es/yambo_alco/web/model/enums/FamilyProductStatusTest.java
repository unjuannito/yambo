package es.yambo_alco.web.model.enums;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;

class FamilyProductStatusTest {

    @Test
    void draft_ShouldBeAppendedAfterExistingStatusesSoPersistedOrdinalsDoNotChange() {
        assertEquals(0, FamilyProductStatus.OPEN.ordinal());
        assertEquals(5, FamilyProductStatus.CANCELED.ordinal());
        assertEquals(6, FamilyProductStatus.DRAFT.ordinal());
        assertEquals(6, FamilyProductStatus.DRAFT.getValue());
        assertEquals(FamilyProductStatus.DRAFT, FamilyProductStatus.fromValue(6));
    }

    @Test
    void orderProductStatus_ShouldMirrorFamilyStatus_AndMapDraftToOpen() {
        for (FamilyProductStatus status : FamilyProductStatus.values()) {
            OrderProductStatus expected = status == FamilyProductStatus.DRAFT
                    ? OrderProductStatus.OPEN
                    : OrderProductStatus.valueOf(status.name());
            assertEquals(expected, OrderProductStatus.fromFamilyProductStatus(status));
        }
    }
}
