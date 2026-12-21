import { defineRouteConfig } from "@medusajs/admin-sdk"
import { ArrowUpRightOnBox } from "@medusajs/icons"
import {
  Badge,
  Button,
  Container,
  Drawer,
  FocusModal,
  Heading,
  Input,
  Prompt,
  Select,
  Switch,
  Table,
  Text,
  Textarea,
  toast,
} from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { sdk } from "../../lib/sdk"

const PAGE_SIZE = 20

type Redirect = {
  id: string
  from_path: string
  to_path: string
  status_code: number
  is_active: boolean
  source: string
  note: string | null
}

type Stats = {
  total: number
  active: number
  inactive: number
  to_homepage: number
  chained: number
  loops: number
}

type Draft = {
  from_path: string
  to_path: string
  status_code: number
  is_active: boolean
  note: string
}

function emptyDraft(): Draft {
  return { from_path: "", to_path: "", status_code: 301, is_active: true, note: "" }
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <Text size="small" weight="plus" leading="compact">
        {label}
      </Text>
      {children}
    </div>
  )
}

function StatCard({ label, value, warn }: { label: string; value: number; warn?: boolean }) {
  return (
    <div className="flex flex-col rounded-lg border border-ui-border-base px-4 py-3">
      <Text size="xsmall" className="text-ui-fg-subtle">
        {label}
      </Text>
      <Text
        size="large"
        weight="plus"
        className={warn && value > 0 ? "text-ui-fg-error" : undefined}
      >
        {value.toLocaleString()}
      </Text>
    </div>
  )
}

function RedirectFields({ draft, setDraft }: { draft: Draft; setDraft: (d: Draft) => void }) {
  return (
    <div className="flex flex-col gap-4">
      <Field label="From path (old URL)">
        <Input
          placeholder="/collections/clearance"
          value={draft.from_path}
          onChange={(e) => setDraft({ ...draft, from_path: e.target.value })}
        />
      </Field>
      <Field label="To (path or full URL)">
        <Input
          placeholder="/collections/summer-sale"
          value={draft.to_path}
          onChange={(e) => setDraft({ ...draft, to_path: e.target.value })}
        />
      </Field>
      <Field label="Status code">
        <Select
          value={String(draft.status_code)}
          onValueChange={(v) => setDraft({ ...draft, status_code: Number(v) })}
        >
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
          <Select.Content>
            <Select.Item value="301">301 — Permanent</Select.Item>
            <Select.Item value="302">302 — Temporary</Select.Item>
            <Select.Item value="307">307 — Temporary (preserve method)</Select.Item>
            <Select.Item value="308">308 — Permanent (preserve method)</Select.Item>
          </Select.Content>
        </Select>
      </Field>
      <div className="flex items-center gap-2">
        <Switch
          checked={draft.is_active}
          onCheckedChange={(c) => setDraft({ ...draft, is_active: c })}
        />
        <Text size="small">Active</Text>
      </div>
      <Field label="Note (optional)">
        <Input
          value={draft.note}
          onChange={(e) => setDraft({ ...draft, note: e.target.value })}
        />
      </Field>
    </div>
  )
}

const RedirectsPage = () => {
  const queryClient = useQueryClient()
  const [q, setQ] = useState("")
  const [status, setStatus] = useState("")
  const [offset, setOffset] = useState(0)
  const [creating, setCreating] = useState(false)
  const [importing, setImporting] = useState(false)
  const [csv, setCsv] = useState("")
  const [editing, setEditing] = useState<Redirect | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<Redirect | null>(null)
  const [draft, setDraft] = useState<Draft>(emptyDraft())

  const params = new URLSearchParams({ limit: String(PAGE_SIZE), offset: String(offset) })
  if (q) params.set("q", q)
  if (status) params.set("status", status)

  const { data, isLoading } = useQuery<{ redirects: Redirect[]; count: number }>({
    queryKey: ["redirects", q, status, offset],
    queryFn: () => sdk.client.fetch(`/admin/redirects?${params.toString()}`),
  })

  const { data: stats } = useQuery<Stats>({
    queryKey: ["redirects-stats"],
    queryFn: () => sdk.client.fetch("/admin/redirects/stats"),
  })

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["redirects"] })
    queryClient.invalidateQueries({ queryKey: ["redirects-stats"] })
  }

  const save = useMutation({
    mutationFn: (payload: Draft) =>
      sdk.client.fetch("/admin/redirects", { method: "POST", body: payload }),
    onSuccess: () => {
      invalidate()
      setCreating(false)
      setEditing(null)
      toast.success("Redirect saved")
    },
    onError: (e: unknown) =>
      toast.error(e instanceof Error ? e.message : "Failed to save"),
  })

  const remove = useMutation({
    mutationFn: (id: string) =>
      sdk.client.fetch(`/admin/redirects/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      invalidate()
      setDeleteTarget(null)
      toast.success("Redirect deleted")
    },
    onError: (e: unknown) =>
      toast.error(e instanceof Error ? e.message : "Failed to delete"),
  })

  const importCsv = useMutation({
    mutationFn: async (text: string) => {
      const rows = text
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean)
        .map((l) => l.split(","))
        .filter((cols) => cols.length >= 2 && !/^from/i.test(cols[0]))
        .map((cols) => ({
          from_path: cols[0].trim(),
          to_path: cols[1].trim(),
          status_code: cols[2] ? Number(cols[2].trim()) : 301,
        }))
      if (!rows.length) throw new Error("No valid rows (expected: from_path,to_path[,status])")
      // chunk to stay well under the body limit
      let created = 0
      let updated = 0
      for (let i = 0; i < rows.length; i += 500) {
        const chunk = rows.slice(i, i + 500)
        const r = await sdk.client.fetch<{ created: number; updated: number }>(
          "/admin/redirects/bulk",
          { method: "POST", body: { redirects: chunk, source: "import" } }
        )
        created += r.created ?? 0
        updated += r.updated ?? 0
      }
      return { created, updated, total: rows.length }
    },
    onSuccess: (r) => {
      invalidate()
      setImporting(false)
      setCsv("")
      toast.success(`Imported ${r.total} (${r.created} new, ${r.updated} updated)`)
    },
    onError: (e: unknown) =>
      toast.error(e instanceof Error ? e.message : "Import failed"),
  })

  const submit = () => {
    if (!draft.from_path.trim() || !draft.to_path.trim()) {
      toast.error("From and To are required")
      return
    }
    save.mutate(draft)
  }

  const rows = data?.redirects ?? []
  const count = data?.count ?? 0
  const to = Math.min(offset + PAGE_SIZE, count)

  return (
    <Container className="p-0">
      <div className="flex items-center justify-between px-6 py-4">
        <div>
          <Heading level="h1">URL Redirects</Heading>
          <Text size="small" className="text-ui-fg-subtle">
            Manage permanent and temporary storefront redirects, detect chains
            and loops, and preserve SEO equity across migrations.
          </Text>
        </div>
        <div className="flex gap-2">
          <Button size="small" variant="secondary" onClick={() => setImporting(true)}>
            Import CSV
          </Button>
          <Button
            size="small"
            onClick={() => {
              setDraft(emptyDraft())
              setCreating(true)
            }}
          >
            Add redirect
          </Button>
        </div>
      </div>

      {stats && (
        <div className="grid grid-cols-2 gap-3 px-6 pb-4 md:grid-cols-6">
          <StatCard label="Total" value={stats.total} />
          <StatCard label="Active" value={stats.active} />
          <StatCard label="Inactive" value={stats.inactive} />
          <StatCard label="→ Homepage" value={stats.to_homepage} />
          <StatCard label="Chained" value={stats.chained} warn />
          <StatCard label="Loops" value={stats.loops} warn />
        </div>
      )}

      <div className="flex items-center gap-2 border-t px-6 py-4">
        <Input
          size="small"
          placeholder="Search from / to…"
          value={q}
          onChange={(e) => {
            setOffset(0)
            setQ(e.target.value)
          }}
        />
        <Select
          value={status || "all"}
          onValueChange={(v) => {
            setOffset(0)
            setStatus(v === "all" ? "" : v)
          }}
        >
          <Select.Trigger className="w-40">
            <Select.Value />
          </Select.Trigger>
          <Select.Content>
            <Select.Item value="all">All</Select.Item>
            <Select.Item value="active">Active</Select.Item>
            <Select.Item value="inactive">Inactive</Select.Item>
          </Select.Content>
        </Select>
      </div>

      <Table>
        <Table.Header>
          <Table.Row>
            <Table.HeaderCell>From</Table.HeaderCell>
            <Table.HeaderCell>To</Table.HeaderCell>
            <Table.HeaderCell>Code</Table.HeaderCell>
            <Table.HeaderCell>Active</Table.HeaderCell>
            <Table.HeaderCell />
          </Table.Row>
        </Table.Header>
        <Table.Body>
          {rows.map((r) => (
            <Table.Row key={r.id}>
              <Table.Cell className="font-mono text-ui-fg-subtle">{r.from_path}</Table.Cell>
              <Table.Cell className="font-mono text-ui-fg-subtle">{r.to_path}</Table.Cell>
              <Table.Cell>
                <Badge size="2xsmall">{r.status_code}</Badge>
              </Table.Cell>
              <Table.Cell>
                {r.is_active ? (
                  <Badge size="2xsmall" color="green">active</Badge>
                ) : (
                  <Badge size="2xsmall" color="grey">off</Badge>
                )}
              </Table.Cell>
              <Table.Cell>
                <div className="flex justify-end gap-2">
                  <Button
                    size="small"
                    variant="secondary"
                    onClick={() => {
                      setDraft({
                        from_path: r.from_path,
                        to_path: r.to_path,
                        status_code: r.status_code,
                        is_active: r.is_active,
                        note: r.note ?? "",
                      })
                      setEditing(r)
                    }}
                  >
                    Edit
                  </Button>
                  <Button size="small" variant="secondary" onClick={() => setDeleteTarget(r)}>
                    Delete
                  </Button>
                </div>
              </Table.Cell>
            </Table.Row>
          ))}
        </Table.Body>
      </Table>

      {!isLoading && rows.length === 0 && (
        <Text size="small" className="px-6 py-4 text-ui-fg-subtle">
          {q || status
            ? "No redirects match this search."
            : "No redirects yet — use Add redirect or Import CSV to create some."}
        </Text>
      )}

      <div className="flex items-center justify-between px-6 py-3">
        <Text size="small" className="text-ui-fg-subtle">
          {count === 0 ? 0 : offset + 1}–{to} of {count}
        </Text>
        <div className="flex gap-2">
          <Button
            size="small"
            variant="secondary"
            disabled={offset === 0}
            onClick={() => setOffset(Math.max(0, offset - PAGE_SIZE))}
          >
            Previous
          </Button>
          <Button
            size="small"
            variant="secondary"
            disabled={to >= count}
            onClick={() => setOffset(offset + PAGE_SIZE)}
          >
            Next
          </Button>
        </div>
      </div>

      {/* Create — FocusModal */}
      <FocusModal open={creating} onOpenChange={setCreating}>
        <FocusModal.Content>
          <FocusModal.Header>
            <Button size="small" onClick={submit} isLoading={save.isPending}>
              Create
            </Button>
          </FocusModal.Header>
          <FocusModal.Body className="flex flex-col items-center overflow-auto p-6">
            <div className="w-full max-w-xl">
              <Heading level="h2" className="mb-4">
                Add redirect
              </Heading>
              <RedirectFields draft={draft} setDraft={setDraft} />
            </div>
          </FocusModal.Body>
        </FocusModal.Content>
      </FocusModal>

      {/* Edit — Drawer */}
      <Drawer open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <Drawer.Content>
          <Drawer.Header>
            <Drawer.Title>Edit redirect</Drawer.Title>
          </Drawer.Header>
          <Drawer.Body className="overflow-auto">
            <RedirectFields draft={draft} setDraft={setDraft} />
          </Drawer.Body>
          <Drawer.Footer>
            <Drawer.Close asChild>
              <Button size="small" variant="secondary">
                Cancel
              </Button>
            </Drawer.Close>
            <Button size="small" onClick={submit} isLoading={save.isPending}>
              Save
            </Button>
          </Drawer.Footer>
        </Drawer.Content>
      </Drawer>

      {/* Import CSV — FocusModal */}
      <FocusModal open={importing} onOpenChange={setImporting}>
        <FocusModal.Content>
          <FocusModal.Header>
            <Button
              size="small"
              onClick={() => importCsv.mutate(csv)}
              isLoading={importCsv.isPending}
            >
              Import
            </Button>
          </FocusModal.Header>
          <FocusModal.Body className="flex flex-col items-center overflow-auto p-6">
            <div className="flex w-full max-w-2xl flex-col gap-3">
              <Heading level="h2">Import redirects (CSV)</Heading>
              <Text size="small" className="text-ui-fg-subtle">
                One redirect per line: <code>from_path,to_path[,status]</code>. A
                header row is skipped. Existing rows update idempotently by
                from-path.
              </Text>
              <Textarea
                className="font-mono"
                rows={14}
                placeholder={"/collections/clearance,/collections/summer-sale,301\n/old-page,/new-page"}
                value={csv}
                onChange={(e) => setCsv(e.target.value)}
              />
            </div>
          </FocusModal.Body>
        </FocusModal.Content>
      </FocusModal>

      {/* Delete — Prompt */}
      <Prompt open={!!deleteTarget} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <Prompt.Content>
          <Prompt.Header>
            <Prompt.Title>Delete redirect</Prompt.Title>
            <Prompt.Description>
              Delete the redirect from “{deleteTarget?.from_path}”?
            </Prompt.Description>
          </Prompt.Header>
          <Prompt.Footer>
            <Prompt.Cancel>Cancel</Prompt.Cancel>
            <Prompt.Action onClick={() => deleteTarget && remove.mutate(deleteTarget.id)}>
              Delete
            </Prompt.Action>
          </Prompt.Footer>
        </Prompt.Content>
      </Prompt>
    </Container>
  )
}

export const config = defineRouteConfig({
  label: "URL Redirects",
  icon: ArrowUpRightOnBox,
})

export default RedirectsPage
