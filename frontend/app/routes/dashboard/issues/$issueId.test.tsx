import { render, screen } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import IssueDetailPage from "./$issueId";
import { issueService } from "~/services/issueService";

const useParamsMock = vi.fn();
const useAuthMock = vi.fn();

vi.mock("react-router", () => ({
    useParams: () => useParamsMock(),
    Link: ({ children }: { children: React.ReactNode }) => children,
}));

vi.mock("~/hooks/useAuth", () => ({
    useAuth: () => useAuthMock(),
}));

vi.mock("~/services/issueService", () => ({
    issueService: {
        getIssue: vi.fn().mockRejectedValue(new Error("not found")),
        getAllIssues: vi.fn().mockResolvedValue({ content: [] }),
        getWatchers: vi.fn().mockResolvedValue([]),
        addWatcher: vi.fn(),
        removeWatcher: vi.fn(),
    },
}));

vi.mock("~/components/issues", () => ({
    IssueStatusBadge: () => null,
    IssueCommentForm: () => null,
    IssueSidebarInfo: () => null,
    IssueChatMessage: ({ message }: { message: { id: string; userVisual?: unknown } }) => (
        <div data-testid={`message-${message.id}`}>{JSON.stringify(message.userVisual ?? null)}</div>
    ),
}));

describe("Issue Detail Route", () => {
    it("shows loading state when issueId is missing", () => {
        useParamsMock.mockReturnValue({});
        useAuthMock.mockReturnValue({ user: null });

        render(<IssueDetailPage />);

        expect(screen.getByText("Cargando incidencia...")).toBeInTheDocument();
    });

    it("shows error message when issue fails to load", async () => {
        useParamsMock.mockReturnValue({ issueId: "ISS-99" });
        useAuthMock.mockReturnValue({
            user: {
                permissions: [{ obj: "issue", actions: ["update"] }],
            },
        });

        render(<IssueDetailPage />);

        expect(await screen.findByText("not found")).toBeInTheDocument();
    });

    it("passes each author's visual from the API on to the chat, and none for historical messages", async () => {
        useParamsMock.mockReturnValue({ issueId: "ISS-1" });
        useAuthMock.mockReturnValue({ user: { permissions: [{ obj: "issue", actions: ["read"] }] } });
        vi.mocked(issueService.getIssue).mockResolvedValueOnce({
            id: "ISS-1",
            orderedProductIds: [],
            title: "Talla",
            description: "No me vale",
            status: "OPEN",
            createdBy: "FAM1",
            userName: "Familia",
            userVisual: null,
            createdAt: "2024-01-15T10:00:00Z",
            updatedAt: "2024-01-15T10:00:00Z",
            comments: [
                { id: "C1", issueId: "ISS-1", userId: "STF1", userName: "Lau", text: "Lo miro", createdAt: "2024-01-15T11:00:00Z", userVisual: { photo: null, avatar: null } },
                { id: "C2", issueId: "ISS-1", userId: "STF2", userName: "Juan", text: "Hecho", createdAt: "2024-01-15T12:00:00Z" },
            ],
        } as never);

        render(<IssueDetailPage />);

        expect(await screen.findByTestId("message-description")).toHaveTextContent("null");
        expect(screen.getByTestId("message-C1")).toHaveTextContent('{"photo":null,"avatar":null}');
        expect(screen.getByTestId("message-C2")).toHaveTextContent("null");
    });
});
