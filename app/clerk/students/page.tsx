"use client";

import * as React from "react";
import { Copy, Loader2, MessageCircle, Pencil, Search, Users } from "lucide-react";
import { useAdminData } from "@/components/providers/admin-data-provider";
import { useInstituteConfig } from "@/components/providers/institute-provider";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { normalizeIndianPhone } from "@/lib/admin/whatsapp";
import { PageHeader } from "@/components/shell/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "@/components/ui/sonner";

export default function ClerkStudentsPage() {
  const { terminology, config } = useInstituteConfig();
  const { studentSummaries, groups, isLiveSupabase } = useAdminData();

  const [query, setQuery] = React.useState("");
  const [debouncedQuery, setDebouncedQuery] = React.useState("");
  const [editId, setEditId] = React.useState<string | null>(null);
  const [fullName, setFullName] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [guardianName, setGuardianName] = React.useState("");
  const [guardianPhone, setGuardianPhone] = React.useState("");
  const [groupId, setGroupId] = React.useState("");
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    const t = setTimeout(() => setDebouncedQuery(query), 250);
    return () => clearTimeout(t);
  }, [query]);

  // Type-to-search only (debounced)
  const q = debouncedQuery.trim().toLowerCase();
  const matches = React.useMemo(() => {
    if (!q) return [];
    return studentSummaries.filter(
      (s) =>
        s.student.fullName.toLowerCase().includes(q) ||
        s.student.admissionNo.toLowerCase().includes(q) ||
        s.student.phone.toLowerCase().includes(q) ||
        s.student.guardianPhone.toLowerCase().includes(q)
    );
  }, [studentSummaries, q]);

  const openEdit = (id: string) => {
    const target = studentSummaries.find((s) => s.student.id === id);
    if (!target) return;
    setEditId(id);
    setFullName(target.student.fullName);
    setPhone(target.student.phone);
    setGuardianName(target.student.guardianName);
    setGuardianPhone(target.student.guardianPhone);
    setGroupId(target.groupIds[0] ?? "");
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editId || !fullName.trim()) return;
    setSaving(true);
    try {
      if (isLiveSupabase || isSupabaseConfigured()) {
        const supabase = createClient();
        const { error } = await supabase
          .from("students")
          .update({
            full_name: fullName.trim(),
            phone: phone.trim() || null,
            guardian_name: guardianName.trim() || null,
            guardian_phone: guardianPhone.trim() || null,
          })
          .eq("id", editId);
        if (error) throw error;

        if (groupId) {
          await supabase.from("enrollments").delete().eq("student_id", editId);
          await supabase
            .from("enrollments")
            .insert({ student_id: editId, group_id: groupId, status: "active" });
        }
      }
      toast.success("Student updated — refresh to see latest changes");
      setEditId(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update student");
    } finally {
      setSaving(false);
    }
  };

  const copyPortalLink = (token: string) => {
    const url = `${window.location.origin}/portal/${token}`;
    navigator.clipboard.writeText(url);
    toast.success("Parent Portal magic link copied!");
  };

  const sharePortalWhatsApp = (token: string, name: string, num: string) => {
    const digits = normalizeIndianPhone(num);
    if (!digits) return "";
    const url = `${window.location.origin}/portal/${token}`;
    const msg = `Hello! Here is the Parent Portal link for ${name} at ${config.name}: ${url}`;
    return `https://wa.me/${digits}?text=${encodeURIComponent(msg)}`;
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title={`${terminology.student} Quick Edit & Portals`}
        description={`Search any ${terminology.student.toLowerCase()} to update details, transfer ${terminology.batches.toLowerCase()}, or share their Parent Portal magic link.`}
      />

      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={`Type ${terminology.student.toLowerCase()} name, ID, or phone...`}
          className="pl-9"
        />
      </div>

      {!q ? (
        <Card className="p-8 text-center text-xs text-muted-foreground">
          <Users className="mx-auto mb-2 h-6 w-6 opacity-50" />
          Start typing to search {terminology.students.toLowerCase()}.
        </Card>
      ) : matches.length === 0 ? (
        <Card className="p-8 text-center text-xs text-muted-foreground">
          No matching {terminology.students.toLowerCase()} found.
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {matches.map((s) => {
            const waUrl = sharePortalWhatsApp(
              s.student.portalToken,
              s.student.fullName,
              s.student.guardianPhone || s.student.phone
            );
            return (
              <Card key={s.student.id} className="p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-foreground truncate">
                      {s.student.fullName}
                    </div>
                    <div className="text-[11px] text-muted-foreground">
                      <span className="font-mono">{s.student.admissionNo}</span> •{" "}
                      {s.groupNames.join(", ") || "Unassigned"}
                    </div>
                  </div>
                  <Badge variant="outline" className="capitalize shrink-0">
                    {s.student.status}
                  </Badge>
                </div>
                <div className="text-xs text-muted-foreground tabular-nums">
                  Guardian: {s.student.guardianName || "—"} •{" "}
                  {s.student.guardianPhone || s.student.phone || "—"}
                </div>
                <div className="flex flex-wrap gap-2 border-t border-border/70 pt-3">
                  <Button size="sm" variant="outline" className="h-8 text-xs" onClick={() => openEdit(s.student.id)}>
                    <Pencil className="h-3.5 w-3.5" />
                    Quick Edit
                  </Button>
                  <Button size="sm" variant="outline" className="h-8 text-xs" onClick={() => copyPortalLink(s.student.portalToken)}>
                    <Copy className="h-3.5 w-3.5" />
                    Copy Link
                  </Button>
                  {waUrl && (
                    <Button size="sm" variant="soft" className="h-8 text-xs" asChild>
                      <a href={waUrl} target="_blank" rel="noopener noreferrer">
                        <MessageCircle className="h-3.5 w-3.5" />
                        Share
                      </a>
                    </Button>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Dialog open={Boolean(editId)} onOpenChange={(o) => !o && setEditId(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit {terminology.student}</DialogTitle>
            <DialogDescription>
              Updates student contact details and {terminology.batch.toLowerCase()} assignment.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="qe-name">Full Name</Label>
              <Input id="qe-name" value={fullName} onChange={(e) => setFullName(e.target.value)} required />
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="qe-phone">Student Phone</Label>
                <Input id="qe-phone" value={phone} onChange={(e) => setPhone(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="qe-gname">Guardian Name</Label>
                <Input id="qe-gname" value={guardianName} onChange={(e) => setGuardianName(e.target.value)} />
              </div>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="qe-gphone">Guardian Phone</Label>
                <Input id="qe-gphone" value={guardianPhone} onChange={(e) => setGuardianPhone(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label>Transfer {terminology.batch}</Label>
                <Select value={groupId} onValueChange={setGroupId}>
                  <SelectTrigger>
                    <SelectValue placeholder={`Select ${terminology.batch}`} />
                  </SelectTrigger>
                  <SelectContent>
                    {groups.map((g) => (
                      <SelectItem key={g.id} value={g.id}>
                        {g.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setEditId(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                Save Changes
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
