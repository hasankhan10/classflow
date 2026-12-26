"use client";

import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Loader2, Plus, Trash2, UserPlus } from "lucide-react";
import { useInstituteConfig } from "@/components/providers/institute-provider";
import { useAdminData } from "@/components/providers/admin-data-provider";
import type { AdminStaffMember } from "@/lib/admin/types";
import { getInitials } from "@/lib/utils";
import { PageHeader } from "@/components/shell/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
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

const staffSchema = z.object({
  fullName: z.string().min(2, "Enter full name"),
  email: z.string().email("Enter a valid email"),
  phone: z.string().optional(),
  password: z.string().min(6, "Minimum 6 characters"),
});

type StaffFormValues = z.infer<typeof staffSchema>;

export default function AdminStaffPage() {
  const { terminology } = useInstituteConfig();
  const {
    staff,
    isLiveSupabase,
    addStaffMember,
    toggleStaffActive,
    deleteStaffMember,
  } = useAdminData();

  const [staffDialogOpen, setStaffDialogOpen] = React.useState(false);
  const [staffRole, setStaffRole] = React.useState<"teacher" | "clerk">(
    "teacher"
  );
  const [addingStaff, setAddingStaff] = React.useState(false);
  const [staffToDelete, setStaffToDelete] =
    React.useState<AdminStaffMember | null>(null);
  const [deletingStaff, setDeletingStaff] = React.useState(false);

  const staffForm = useForm<StaffFormValues>({
    resolver: zodResolver(staffSchema),
    defaultValues: { fullName: "", email: "", phone: "+91 ", password: "" },
  });

  const handleAddStaff = async (values: StaffFormValues) => {
    setAddingStaff(true);
    try {
      const created = await addStaffMember({
        fullName: values.fullName,
        email: values.email,
        phone: values.phone ?? "",
        role: staffRole,
        password: values.password,
      });
      toast.success(`${created.fullName} added as ${staffRole}`, {
        description: isLiveSupabase
          ? "Auth user and profile created."
          : "Added to local staff roster (preview mode).",
      });
      staffForm.reset();
      setStaffDialogOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not add staff");
    } finally {
      setAddingStaff(false);
    }
  };

  const handleDeleteStaff = async () => {
    if (!staffToDelete) return;
    setDeletingStaff(true);
    try {
      await deleteStaffMember(staffToDelete.id);
      toast.success(`${staffToDelete.fullName} deleted`);
      setStaffToDelete(null);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not delete staff"
      );
    } finally {
      setDeletingStaff(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Staff Management"
        description="Add or deactivate Teacher and Clerk logins (enforced by RLS)."
        actions={
          <Button size="sm" onClick={() => setStaffDialogOpen(true)}>
            <UserPlus className="h-3.5 w-3.5" />
            Add Staff
          </Button>
        }
      />

      <Card>
        <CardHeader className="pb-3">
          <CardTitle>Staff Roster</CardTitle>
          <CardDescription>
            {staff.length} staff account{staff.length === 1 ? "" : "s"} registered.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Staff Member</TableHead>
                <TableHead className="hidden sm:table-cell">Phone</TableHead>
                <TableHead>Role</TableHead>
                <TableHead className="text-right">Status</TableHead>
                <TableHead className="text-right">Active</TableHead>
                <TableHead className="text-right">Delete</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {staff.map((member) => (
                <TableRow key={member.id}>
                  <TableCell>
                    <div className="flex items-center gap-2.5">
                      <Avatar className="h-8 w-8">
                        <AvatarFallback className="bg-zinc-100 dark:bg-zinc-800 text-[10px] font-semibold">
                          {getInitials(member.fullName)}
                        </AvatarFallback>
                      </Avatar>
                      <div className="min-w-0">
                        <div className="text-xs font-medium text-foreground truncate">
                          {member.fullName}
                        </div>
                        <div className="text-[11px] text-muted-foreground truncate">
                          {member.email}
                        </div>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="hidden sm:table-cell text-xs tabular-nums text-muted-foreground">
                    {member.phone || "—"}
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={member.role === "admin" ? "default" : "outline"}
                      className="capitalize"
                    >
                      {member.role}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <Badge variant={member.isActive ? "success" : "secondary"}>
                      {member.isActive ? "Active" : "Inactive"}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end">
                      <Switch
                        checked={member.isActive}
                        disabled={member.role === "admin"}
                        onCheckedChange={async (checked) => {
                          try {
                            await toggleStaffActive(member.id, checked);
                            toast(
                              `${member.fullName} ${
                                checked ? "activated" : "deactivated"
                              }`
                            );
                          } catch (err) {
                            toast.error(
                              err instanceof Error
                                ? err.message
                                : "Could not update status"
                            );
                          }
                        }}
                        aria-label={`Toggle active status for ${member.fullName}`}
                      />
                    </div>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end">
                      <button
                        type="button"
                        disabled={member.role === "admin"}
                        onClick={() => setStaffToDelete(member)}
                        className="inline-flex h-9 w-9 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-red-500/10 hover:text-destructive disabled:opacity-40 disabled:pointer-events-none cursor-pointer touch-manipulation"
                        aria-label={`Delete ${member.fullName}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog open={staffDialogOpen} onOpenChange={setStaffDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Staff Account</DialogTitle>
            <DialogDescription>
              Provisions a new login with strict role-based permissions.
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={staffForm.handleSubmit(handleAddStaff)}
            className="space-y-4"
          >
            <div className="space-y-1.5">
              <Label htmlFor="staff-name">Full Name</Label>
              <Input
                id="staff-name"
                placeholder="e.g., Amitava Sengupta"
                {...staffForm.register("fullName")}
              />
              {staffForm.formState.errors.fullName && (
                <p className="text-[11px] text-destructive">
                  {staffForm.formState.errors.fullName.message}
                </p>
              )}
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="staff-email">Email</Label>
                <Input
                  id="staff-email"
                  type="email"
                  placeholder="teacher@institute.in"
                  {...staffForm.register("email")}
                />
                {staffForm.formState.errors.email && (
                  <p className="text-[11px] text-destructive">
                    {staffForm.formState.errors.email.message}
                  </p>
                )}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="staff-phone">Phone</Label>
                <Input
                  id="staff-phone"
                  placeholder="+91 98201 11220"
                  {...staffForm.register("phone")}
                />
              </div>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Role</Label>
                <Select
                  value={staffRole}
                  onValueChange={(v) => setStaffRole(v as "teacher" | "clerk")}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="teacher">{terminology.teacher}</SelectItem>
                    <SelectItem value="clerk">Clerk / Front Desk</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="staff-password">Temporary Password</Label>
                <Input
                  id="staff-password"
                  type="password"
                  placeholder="Min 6 chars"
                  {...staffForm.register("password")}
                />
                {staffForm.formState.errors.password && (
                  <p className="text-[11px] text-destructive">
                    {staffForm.formState.errors.password.message}
                  </p>
                )}
              </div>
            </div>
            <DialogFooter className="pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setStaffDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={addingStaff}>
                {addingStaff ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Plus className="h-4 w-4" />
                )}
                Create Account
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(staffToDelete)}
        onOpenChange={(open) => !open && setStaffToDelete(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Staff Account</DialogTitle>
            <DialogDescription>
              Permanently delete{" "}
              <span className="font-medium text-foreground">
                {staffToDelete?.fullName}
              </span>{" "}
              ({staffToDelete?.email})? This removes their login and profile and
              cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setStaffToDelete(null)}
              disabled={deletingStaff}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={handleDeleteStaff}
              disabled={deletingStaff}
            >
              {deletingStaff ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Trash2 className="h-4 w-4" />
              )}
              Delete Staff
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
