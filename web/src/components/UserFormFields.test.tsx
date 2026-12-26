import { describe, expect, test } from "vitest";
import userEvent from "@testing-library/user-event";
import { useForm } from "@mantine/form";
import UserFormFields from "./UserFormFields";
import { EMPTY_USER_FORM, type UserFormValues } from "../utils/userForm";
import { renderWithProviders, screen } from "../test/render";

function Harness() {
  const form = useForm<UserFormValues>({ initialValues: EMPTY_USER_FORM });
  return (
    <>
      <UserFormFields form={form} />
      <output>{JSON.stringify(form.values)}</output>
    </>
  );
}

describe("UserFormFields", () => {
  test("binds name, email, language and the administrator checkbox to the form", async () => {
    const user = userEvent.setup();
    renderWithProviders(<Harness />);
    await user.type(screen.getByRole("textbox", { name: "Name" }), "Bob");
    await user.type(screen.getByRole("textbox", { name: "Email" }), "bob@aleph.local");
    await user.click(screen.getByRole("combobox", { name: "Language" }));
    await user.click(await screen.findByRole("option", { name: "Polski" }));
    await user.click(screen.getByRole("checkbox", { name: "Administrator" }));
    expect(JSON.parse(screen.getByRole("status").textContent!)).toEqual({
      name: "Bob",
      email: "bob@aleph.local",
      admin: true,
      language: "pl",
    });
  });
});
