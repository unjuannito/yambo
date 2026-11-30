import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { expect, it, vi } from "vitest";
import { ConfirmDialog } from "./ConfirmDialog";

it("labels the dialog, traps focus, handles Escape and restores focus", () => {
  function Harness() {
    const [open, setOpen] = useState(false);
    return (
      <>
        <button onClick={() => setOpen(true)}>Abrir</button>
        <ConfirmDialog
          isOpen={open}
          title="Confirmar cambios"
          message="Revisa los datos"
          onClose={() => setOpen(false)}
          onConfirm={vi.fn()}
        />
      </>
    );
  }
  render(<Harness />);
  const opener = screen.getByText("Abrir");
  opener.focus();
  fireEvent.click(opener);
  const dialog = screen.getByRole("dialog", { name: "Confirmar cambios" });
  const cancel = screen.getByRole("button", { name: "Cancelar" });
  const confirm = screen.getByRole("button", { name: "Confirmar" });
  expect(cancel).toHaveFocus();
  confirm.focus();
  fireEvent.keyDown(confirm, { key: "Tab" });
  expect(cancel).toHaveFocus();
  fireEvent.keyDown(cancel, { key: "Tab", shiftKey: true });
  expect(confirm).toHaveFocus();
  fireEvent.keyDown(dialog, { key: "Escape" });
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(opener).toHaveFocus();
});
