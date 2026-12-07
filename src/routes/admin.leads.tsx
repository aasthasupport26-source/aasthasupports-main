import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Loader2, Trash2, Users } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import {
  getAdminCustomers,
  getAdminLeads,
  updateLeadStatus,
  deleteLead,
} from "@/lib/admin.functions";

export const Route = createFileRoute("/admin/leads")({
  component: LeadsPage,
});

function LeadsPage() {
  const { accessToken } = useAuth();
  const [items, setItems] = useState<any[]>([]);
  const [customers, setCustomers] = useState<any[]>([]);
  const [customerTotal, setCustomerTotal] = useState(0);
  const [activeView, setActiveView] = useState<"leads" | "customers">("leads");
  const [loadingCustomers, setLoadingCustomers] = useState(false);

  const leadsFn = useServerFn(getAdminLeads);
  const customersFn = useServerFn(getAdminCustomers);
  const updateFn = useServerFn(updateLeadStatus);
  const deleteFn = useServerFn(deleteLead);

  const load = async () => {
    if (!accessToken) return;
    try {
      const rows = await leadsFn({ data: { accessToken } });
      setItems(rows ?? []);
    } catch (err: any) {
      toast.error(err?.message || "Failed to load leads");
    }
  };

  const loadCustomers = async () => {
    if (!accessToken) return;
    setLoadingCustomers(true);
    try {
      const result = await customersFn({ data: { accessToken, limit: 100, offset: 0 } });
      setCustomers(result.customers ?? []);
      setCustomerTotal(result.total ?? 0);
    } catch (err: any) {
      toast.error(err?.message || "Failed to load customers");
    } finally {
      setLoadingCustomers(false);
    }
  };

  useEffect(() => {
    load();
    loadCustomers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accessToken]);

  const update = async (id: string, status: string) => {
    if (!accessToken) return;
    try {
      await updateFn({ data: { accessToken, id, status: status as any } });
      load();
    } catch (err: any) {
      toast.error(err?.message || "Failed to update lead");
    }
  };
  const remove = async (id: string) => {
    if (!accessToken) return;
    if (!confirm("Delete?")) return;
    try {
      await deleteFn({ data: { accessToken, id } });
      load();
    } catch (err: any) {
      toast.error(err?.message || "Failed to delete lead");
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl text-maroon-deep">Contact Leads</h1>
        <p className="text-sm text-muted-foreground">
          Manage contact submissions and registered customer records.
        </p>
      </div>
      <div className="flex gap-2 border-b border-gold/20">
        <button
          type="button"
          onClick={() => setActiveView("leads")}
          className={`px-4 py-2 text-sm border-b-2 transition ${
            activeView === "leads"
              ? "border-maroon-deep text-maroon-deep font-medium"
              : "border-transparent text-muted-foreground hover:text-maroon-deep"
          }`}
        >
          Contact Leads ({items.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveView("customers")}
          className={`px-4 py-2 text-sm border-b-2 transition ${
            activeView === "customers"
              ? "border-maroon-deep text-maroon-deep font-medium"
              : "border-transparent text-muted-foreground hover:text-maroon-deep"
          }`}
        >
          Customers ({customerTotal})
        </button>
      </div>

      {activeView === "leads" ? (
        <div className="space-y-3">
          {items.map((l) => (
            <div key={l.id} className="bg-white rounded-xl border border-gold/20 p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-medium">{String(l.name || "").replace(/[<>]/g, "")}</span>
                    {l.email && (
                      <span className="text-xs text-muted-foreground">
                        {String(l.email).replace(/[<>]/g, "")}
                      </span>
                    )}
                    {l.phone && (
                      <span className="text-xs text-muted-foreground">
                        📞 {String(l.phone).replace(/[<>]/g, "")}
                      </span>
                    )}
                  </div>
                  <p className="text-sm mt-2 whitespace-pre-wrap">
                    {String(l.message || "").replace(/[<>]/g, "")}
                  </p>
                  <div className="text-xs text-muted-foreground mt-2">
                    {new Date(l.created_at).toLocaleString()}
                  </div>
                </div>
                <div className="flex flex-col gap-2 items-end">
                  <select
                    value={l.status || "new"}
                    onChange={(e) => update(l.id, e.target.value)}
                    className="text-xs border rounded px-2 py-1 bg-white"
                  >
                    <option value="new">new</option>
                    <option value="contacted">contacted</option>
                    <option value="resolved">resolved</option>
                  </select>
                  <button
                    onClick={() => remove(l.id)}
                    className="text-rose-600 p-1.5 hover:bg-rose-50 rounded"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
          {items.length === 0 && (
            <div className="text-center text-sm text-muted-foreground py-12">No leads yet.</div>
          )}
        </div>
      ) : loadingCustomers ? (
        <div className="flex justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-maroon" />
        </div>
      ) : customers.length > 0 ? (
        <div className="overflow-x-auto rounded-lg border border-gold/20 bg-white">
          <table className="w-full text-sm">
            <thead className="bg-cream text-xs uppercase text-maroon-deep">
              <tr>
                <th className="p-3 text-left">Customer</th>
                <th className="p-3 text-left">Email</th>
                <th className="p-3 text-left">Phone</th>
                <th className="p-3 text-left">Role</th>
                <th className="p-3 text-left">Joined</th>
              </tr>
            </thead>
            <tbody>
              {customers.map((customer) => (
                <tr key={customer.id} className="border-t border-gold/10">
                  <td className="p-3 font-medium">
                    <span className="inline-flex items-center gap-2">
                      <Users className="h-4 w-4 text-muted-foreground" />
                      {customer.full_name || "Unnamed customer"}
                    </span>
                  </td>
                  <td className="p-3">{customer.email || "—"}</td>
                  <td className="p-3">{customer.phone || "—"}</td>
                  <td className="p-3 capitalize">
                    {customer.is_admin ? "admin" : customer.role || "customer"}
                  </td>
                  <td className="p-3">
                    {customer.created_at ? new Date(customer.created_at).toLocaleDateString() : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {customerTotal > customers.length && (
            <p className="border-t border-gold/10 px-3 py-2 text-xs text-muted-foreground">
              Showing {customers.length} of {customerTotal} customers.
            </p>
          )}
        </div>
      ) : (
        <div className="text-center text-sm text-muted-foreground py-12">No customers found.</div>
      )}
    </div>
  );
}
