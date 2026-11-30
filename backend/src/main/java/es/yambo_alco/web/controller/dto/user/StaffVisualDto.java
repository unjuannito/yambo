package es.yambo_alco.web.controller.dto.user;

import es.yambo_alco.web.model.StaffAvatar;
import es.yambo_alco.web.model.User;
import lombok.AllArgsConstructor;
import lombok.Data;

/**
 * How a team member is pictured next to what they wrote: their photo (when the viewer may see it)
 * with their elephant. Only staff have one; anyone else is shown by their initial.
 */
@Data
@AllArgsConstructor
public class StaffVisualDto {

    /** The photo the viewer is allowed to see; null shows the elephant on its own. */
    private String photo;

    /** Their customised elephant; null means the default one. */
    private StaffAvatar avatar;

    /**
     * Returns null when the user has no team profile. The internal photo (not consented for the
     * public site) is only given to whoever may already see it: people allowed to read users,
     * or its owner. Anyone else gets the public photo, if any.
     */
    public static StaffVisualDto from(User user, User viewer, boolean canSeeInternalPhotos) {
        if (user == null || !user.isStaff()) {
            return null;
        }
        boolean isOwner = viewer != null && user.getId().equals(viewer.getId());
        String photo = canSeeInternalPhotos || isOwner ? user.getStaffPhoto() : user.getPublicStaffPhoto();
        StaffAvatar avatar = user.getStaff() != null ? user.getStaff().getAvatar() : null;
        return new StaffVisualDto(photo, avatar);
    }
}
