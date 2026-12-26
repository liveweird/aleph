import { useTranslation } from "react-i18next";
import { Link as RouterLink, Navigate } from "react-router-dom";
import { Alert, Badge, Button, Group, Menu, Select, Stack, Table, Text } from "@mantine/core";
import { useDebouncedValue } from "@mantine/hooks";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { IconKey, IconPencil, IconPlus, IconTrash, IconUsers } from "@tabler/icons-react";
import { deleteUser, listUsers, type UserResponse } from "../api/users";
import { getUserId, isAdmin } from "../api/session";
import ClearableTextInput from "../components/ClearableTextInput";
import ConfirmDeleteModal from "../components/ConfirmDeleteModal";
import DataTable from "../components/DataTable";
import EmptyState from "../components/EmptyState";
import FilterPanel from "../components/FilterPanel";
import PageHeader from "../components/PageHeader";
import PaginationBar from "../components/PaginationBar";
import ResetPasswordModals from "../components/ResetPasswordModals";
import RowActionsMenu from "../components/RowActionsMenu";
import SortHeader from "../components/SortHeader";
import TableLoadingRow from "../components/TableLoadingRow";
import { useDeleteConfirm } from "../hooks/useDeleteConfirm";
import { usePagedSort } from "../hooks/usePagedSort";
import { useResetPassword } from "../hooks/useResetPassword";
import { isString, useStoredState } from "../hooks/useStoredState";
import { loadErrorMessage, saveErrorMessage } from "../utils/saveError";

const SORT_FIELDS = ["name", "email"] as const;
type SortField = (typeof SORT_FIELDS)[number];

const SETTINGS_KEY = "users";
const COLUMN_COUNT = 4;

const isRole = (value: string): value is "ADMIN" | "USER" => value === "ADMIN" || value === "USER";

export default function Users() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const currentUserId = getUserId();
  const [nameFilter, setNameFilter] = useStoredState(`${SETTINGS_KEY}.filter.name`, "", isString);
  const [emailFilter, setEmailFilter] = useStoredState(`${SETTINGS_KEY}.filter.email`, "", isString);
  const [roleFilter, setRoleFilter] = useStoredState(`${SETTINGS_KEY}.filter.role`, "", isString);
  const activeFilterCount = [nameFilter.trim(), emailFilter.trim(), roleFilter].filter(Boolean).length;

  const [debouncedName] = useDebouncedValue(nameFilter, 300);
  const [debouncedEmail] = useDebouncedValue(emailFilter, 300);

  const { page, setPage, pageSize, setPageSize, sortField, sortDir, sortParam, toggleSort } =
    usePagedSort<SortField>("name", [debouncedName, debouncedEmail, roleFilter], {
      key: SETTINGS_KEY,
      sortFields: SORT_FIELDS,
    });

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["users", page, pageSize, sortParam, debouncedName, debouncedEmail, roleFilter],
    queryFn: () =>
      listUsers({
        page,
        pageSize,
        sort: sortParam,
        name: debouncedName || undefined,
        email: debouncedEmail || undefined,
        role: isRole(roleFilter) ? roleFilter : undefined,
      }),
    placeholderData: keepPreviousData,
    enabled: isAdmin(),
  });

  const deleteConfirm = useDeleteConfirm<UserResponse>({
    mutationFn: (row) => deleteUser(row.id),
    onSuccess: () => {
      // The last row of a later page leaves that page empty.
      if (page > 1 && data?.items.length === 1) setPage(page - 1);
      return queryClient.invalidateQueries({ queryKey: ["users"] });
    },
    successMessage: t("users.toast.deleted"),
  });

  const reset = useResetPassword();

  if (!isAdmin()) return <Navigate to="/" replace />;

  const renderRow = (user: UserResponse) => {
    const self = user.id === currentUserId;
    return (
      <Table.Tr key={user.id}>
        <Table.Td>
          <Group gap={6} wrap="nowrap">
            <Text size="sm" fw={500}>
              {user.name}
            </Text>
            {self && (
              <Badge size="xs" variant="light">
                {t("users.youBadge")}
              </Badge>
            )}
          </Group>
        </Table.Td>
        <Table.Td>
          <Text size="sm">{user.email}</Text>
        </Table.Td>
        <Table.Td>
          {user.roles.includes("ADMIN") ? (
            <Badge variant="outline" color="gray" size="sm">
              {t("common.role.ADMIN")}
            </Badge>
          ) : (
            <Text size="sm" c="dimmed">
              —
            </Text>
          )}
        </Table.Td>
        <Table.Td style={{ width: 1 }} ta="right">
          <RowActionsMenu label={t("common.table.operationsAria", { name: user.name })}>
            <Menu.Item
              component={RouterLink}
              to={`/users/${user.id}/edit`}
              leftSection={<IconPencil size={14} />}
              aria-label={t("common.action.editAria", { name: user.name })}
            >
              {t("common.action.edit")}
            </Menu.Item>
            <Menu.Divider />
            {self ? (
              <Menu.Label maw={220}>{t("users.cannotDeleteSelf")}</Menu.Label>
            ) : (
              <>
                <Menu.Item
                  leftSection={<IconKey size={14} />}
                  onClick={() => reset.request(user)}
                  aria-label={t("users.resetPasswordAria", { name: user.name })}
                >
                  {t("users.resetPassword")}
                </Menu.Item>
                <Menu.Item
                  color="red"
                  leftSection={<IconTrash size={14} />}
                  onClick={() => deleteConfirm.requestDelete(user)}
                  aria-label={t("common.action.deleteAria", { name: user.name })}
                >
                  {t("common.action.delete")}
                </Menu.Item>
              </>
            )}
          </RowActionsMenu>
        </Table.Td>
      </Table.Tr>
    );
  };

  const renderBody = () => {
    if (isLoading && !data) return <TableLoadingRow colSpan={COLUMN_COUNT} />;
    if (data && data.items.length > 0) return data.items.map(renderRow);
    // The alert above already says why there is nothing to list.
    if (isError) return null;
    return (
      <Table.Tr>
        <Table.Td colSpan={COLUMN_COUNT}>
          <EmptyState icon={IconUsers} label={t("users.noUsers")} />
        </Table.Td>
      </Table.Tr>
    );
  };

  return (
    <Stack gap="md">
      <PageHeader
        title={t("users.title")}
        actions={
          <Button component={RouterLink} to="/users/new" leftSection={<IconPlus size={16} />}>
            {t("users.createUser")}
          </Button>
        }
      />

      <FilterPanel activeFilterCount={activeFilterCount} storageKey={SETTINGS_KEY}>
        <ClearableTextInput
          label={t("common.field.name")}
          value={nameFilter}
          onChange={setNameFilter}
          clearLabel={t("common.filter.clearName")}
        />
        <ClearableTextInput
          label={t("common.field.email")}
          value={emailFilter}
          onChange={setEmailFilter}
          clearLabel={t("users.clearEmailFilter")}
        />
        <Select
          label={t("common.field.role")}
          placeholder={t("common.state.any")}
          data={[
            { value: "ADMIN", label: t("common.role.ADMIN") },
            { value: "USER", label: t("users.rolePlain") },
          ]}
          value={roleFilter || null}
          onChange={(v) => setRoleFilter(v ?? "")}
          clearable
          clearButtonProps={{ "aria-label": t("users.clearRoleFilter") }}
        />
      </FilterPanel>

      {isError && (
        <Alert color="red" variant="light" title={t("users.loadFailed")}>
          {loadErrorMessage(error, t)}
        </Alert>
      )}

      <Table.ScrollContainer minWidth={700}>
        <DataTable label={t("users.title")}>
          <Table.Thead>
            <Table.Tr>
              <SortHeader
                field="name"
                label={t("common.field.name")}
                activeField={sortField}
                activeDir={sortDir}
                onToggle={toggleSort}
              />
              <SortHeader
                field="email"
                label={t("common.field.email")}
                activeField={sortField}
                activeDir={sortDir}
                onToggle={toggleSort}
              />
              <Table.Th>{t("common.field.role")}</Table.Th>
              <Table.Th aria-label={t("common.table.operations")} style={{ width: 1 }} />
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>{renderBody()}</Table.Tbody>
        </DataTable>
      </Table.ScrollContainer>

      <PaginationBar
        total={data?.total ?? 0}
        page={page}
        pageSize={pageSize}
        onPageChange={setPage}
        onPageSizeChange={setPageSize}
      />

      <ConfirmDeleteModal
        confirm={deleteConfirm}
        title={t("users.deleteTitle")}
        errorTitle={t("users.deleteFailed")}
        errorMessage={(err) =>
          saveErrorMessage(err, t, {
            forbidden: "users.cannotDeleteSelf",
            notFound: "users.userGone",
            failedStatus: "common.error.actionFailedStatus",
            failed: "common.error.actionFailed",
          })
        }
        body={(target) => (
          <>
            {t("users.deleteBody", { name: target.name, email: target.email })} {t("users.deleteUndone")}
          </>
        )}
      />

      <ResetPasswordModals reset={reset} />
    </Stack>
  );
}
