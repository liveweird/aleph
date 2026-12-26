import { describe, expect, test, vi } from "vitest";
import { notifications } from "@mantine/notifications";
import { showSuccessToast } from "./toast";

describe("showSuccessToast", () => {
  test("shows the message in the success colour", () => {
    const show = vi.spyOn(notifications, "show").mockReturnValue("id");
    showSuccessToast("User deleted");
    expect(show).toHaveBeenCalledWith(expect.objectContaining({ message: "User deleted", color: "teal" }));
    show.mockRestore();
  });
});
