import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import toast from "react-hot-toast";
import { Plus, Edit, Trash2 } from "lucide-react";
import {
  Card,
  Badge,
  Button,
  Modal,
  Input,
  EmptyState,
  SkeletonTable,
  Reveal,
  CarrierLogo,
} from "../../components/ui";
import { bundlesApi, adminApi } from "../../api";
import { formatCurrency } from "../../utils/formatters";
import { NETWORKS } from "../../utils/constants";
import { getErrorMessage } from "../../utils/helpers";

const bundleSchema = z.object({
  network: z.string().min(1, "Network is required"),
  volume: z.string().min(1, "Volume is required (e.g., 1GB, 5GB)"),
  hubnetCost: z
    .string()
    .min(1, "Hubnet cost is required")
    .refine((val) => !isNaN(parseFloat(val)) && parseFloat(val) > 0, {
      message: "Must be a valid positive number",
    }),
  adminPrice: z
    .string()
    .min(1, "Admin price is required")
    .refine((val) => !isNaN(parseFloat(val)) && parseFloat(val) > 0, {
      message: "Must be a valid positive number",
    }),
});

export default function AdminBundlesPage() {
  const [networkFilter, setNetworkFilter] = useState("");
  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [selectedBundle, setSelectedBundle] = useState(null);
  const queryClient = useQueryClient();

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(bundleSchema),
    defaultValues: { network: "", volume: "", hubnetCost: "", adminPrice: "" },
  });

  const {
    register: registerEdit,
    handleSubmit: handleEditSubmit,
    reset: resetEdit,
    setValue: setEditValue,
    formState: { errors: editErrors },
  } = useForm({
    resolver: zodResolver(
      z.object({
        hubnetCost: z
          .string()
          .min(1, "Hubnet cost is required")
          .refine((val) => !isNaN(parseFloat(val)) && parseFloat(val) > 0, {
            message: "Must be a valid positive number",
          }),
        adminPrice: z
          .string()
          .min(1, "Admin price is required")
          .refine((val) => !isNaN(parseFloat(val)) && parseFloat(val) > 0, {
            message: "Must be a valid positive number",
          }),
      })
    ),
  });

  const { data, isLoading } = useQuery({
    queryKey: ["bundles", { network: networkFilter, includeInactive: true }],
    queryFn: () =>
      bundlesApi.getAll({
        network: networkFilter || undefined,
        includeInactive: true,
      }),
  });

  const createMutation = useMutation({
    mutationFn: (payload) => adminApi.createBundle(payload),
    onSuccess: () => {
      toast.success("Bundle created.");
      queryClient.invalidateQueries({ queryKey: ["bundles"] });
      setShowAddModal(false);
      reset();
    },
    onError: (error) => {
      toast.error(getErrorMessage(error, "Unable to create bundle."));
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data: payload }) => adminApi.updateBundle(id, payload),
    onSuccess: () => {
      toast.success("Bundle updated.");
      queryClient.invalidateQueries({ queryKey: ["bundles"] });
      setShowEditModal(false);
      setSelectedBundle(null);
      resetEdit();
    },
    onError: (error) => {
      toast.error(getErrorMessage(error, "Unable to update bundle."));
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => adminApi.deleteBundle(id),
    onSuccess: () => {
      toast.success("Bundle deleted.");
      queryClient.invalidateQueries({ queryKey: ["bundles"] });
      setShowDeleteModal(false);
      setSelectedBundle(null);
    },
    onError: (error) => {
      toast.error(
        getErrorMessage(
          error,
          "Unable to delete bundle. It may be referenced by existing orders."
        )
      );
    },
  });

  const toggleMutation = useMutation({
    mutationFn: ({ id, isActive }) =>
      adminApi.toggleBundleStatus(id, !isActive),
    onSuccess: (res) => {
      toast.success(res?.message || "Bundle status updated.");
      queryClient.invalidateQueries({ queryKey: ["bundles"] });
    },
    onError: (error) => {
      toast.error(error?.message || "Failed to update bundle status.");
    },
  });

  const bundles = data?.data?.bundles || [];
  const totalBundles = data?.data?.count || bundles.length;

  const parseVolume = (volume) => {
    if (!volume) return 0;
    const match = volume.toString().match(/([\d.]+)\s*(GB|MB|TB)/i);
    if (!match) return 0;
    const value = parseFloat(match[1]);
    const unit = match[2].toUpperCase();
    if (unit === "MB") return value / 1000;
    if (unit === "TB") return value * 1000;
    return value;
  };

  const sortedBundles = [...bundles].sort(
    (a, b) => parseVolume(a.volume) - parseVolume(b.volume)
  );

  const onSubmitAdd = (formData) => {
    createMutation.mutate({
      network: formData.network,
      volume: formData.volume.toUpperCase(),
      hubnetCost: parseFloat(formData.hubnetCost),
      adminPrice: parseFloat(formData.adminPrice),
    });
  };

  const onSubmitEdit = (formData) => {
    if (!selectedBundle) return;
    updateMutation.mutate({
      id: selectedBundle.id,
      data: {
        hubnetCost: parseFloat(formData.hubnetCost),
        adminPrice: parseFloat(formData.adminPrice),
      },
    });
  };

  const openEditModal = (bundle) => {
    setSelectedBundle(bundle);
    setEditValue("hubnetCost", bundle.hubnetCost?.toString() || "");
    setEditValue("adminPrice", bundle.adminPrice?.toString() || "");
    setShowEditModal(true);
  };

  return (
    <div className="space-y-6">
      <div className="animate-fade-in-up flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl sm:text-[36px] font-normal text-black leading-tight">
            Data bundles
          </h1>
          <p className="text-sm text-[#686E7E] mt-1">
            Control wholesale Hubnet costs, agent base prices, and availability across networks.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <span className="font-mono text-xs text-[#686E7E]">
            {totalBundles} bundles
          </span>
          <Button onClick={() => setShowAddModal(true)}>
            <Plus className="w-4 h-4" />
            Add bundle
          </Button>
        </div>
      </div>

      {/* Network Filter Pills */}
      <div className="flex items-center gap-2 flex-wrap">
        {[
          { label: "All networks", value: "" },
          ...NETWORKS.map((n) => ({ label: n.label, value: n.value })),
        ].map((net) => (
          <button
            key={net.value || "all"}
            type="button"
            onClick={() => setNetworkFilter(net.value)}
            className={`px-4 py-2 rounded-full text-xs font-medium transition-colors cursor-pointer ${
              networkFilter === net.value
                ? "bg-black text-white"
                : "bg-white text-black lusion-shadow hover:bg-[#E4E6EF]"
            }`}
          >
            {net.label}
          </button>
        ))}
      </div>

      {/* Aligned Bundle Catalog Table */}
      <Reveal as={Card} className="p-6">
        {isLoading ? (
          <SkeletonTable rows={6} columns={7} />
        ) : sortedBundles.length === 0 ? (
          <EmptyState
            icon="empty"
            title="No bundles found"
            description="Create a bundle to make it available to agents and customers."
            action={() => setShowAddModal(true)}
            actionLabel="Add bundle"
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="lusion-table">
              <thead>
                <tr>
                  <th className="text-left">Bundle</th>
                  <th className="text-left">Network</th>
                  <th className="text-right">Hubnet Cost</th>
                  <th className="text-right">Agent Base Price</th>
                  <th className="text-right">Platform Margin</th>
                  <th className="text-center">Status</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {sortedBundles.map((bundle) => {
                  const margin =
                    parseFloat(bundle.adminPrice || 0) -
                    parseFloat(bundle.hubnetCost || 0);
                  return (
                    <tr
                      key={bundle.id}
                      className={!bundle.isActive ? "opacity-55" : ""}
                    >
                      <td className="font-medium text-black whitespace-nowrap">
                        {bundle.volume}{" "}
                        <span className="text-xs font-normal text-[#686E7E]">
                          {bundle.validity || "Non-expiry"}
                        </span>
                      </td>
                      <td>
                        <CarrierLogo network={bundle.network} size="sm" />
                      </td>
                      <td className="text-right font-mono text-xs text-[#686E7E] tabular-nums whitespace-nowrap">
                        {formatCurrency(bundle.hubnetCost)}
                      </td>
                      <td className="text-right font-mono text-xs font-medium text-black tabular-nums whitespace-nowrap">
                        {formatCurrency(bundle.adminPrice)}
                      </td>
                      <td className="text-right font-mono text-xs font-medium text-[#15803D] tabular-nums whitespace-nowrap">
                        +{formatCurrency(margin)}
                      </td>
                      <td className="text-center">
                        <button
                          type="button"
                          onClick={() =>
                            toggleMutation.mutate({
                              id: bundle.id,
                              isActive: bundle.isActive,
                            })
                          }
                          disabled={toggleMutation.isPending}
                          className="cursor-pointer"
                          title="Click to toggle active status"
                        >
                          <Badge
                            variant={bundle.isActive ? "success" : "danger"}
                            size="sm"
                          >
                            {bundle.isActive ? "Active" : "Paused"}
                          </Badge>
                        </button>
                      </td>
                      <td className="text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditModal(bundle)}
                            className="inline-flex items-center justify-center w-8 h-8 rounded-full text-[#686E7E] hover:bg-[#F0F1FA] hover:text-black transition-colors cursor-pointer"
                            title="Edit pricing"
                          >
                            <Edit className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedBundle(bundle);
                              setShowDeleteModal(true);
                            }}
                            className="inline-flex items-center justify-center w-8 h-8 rounded-full text-[#686E7E] hover:bg-[#FEF2F2] hover:text-[#DC2626] transition-colors cursor-pointer"
                            title="Delete bundle"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Reveal>

      {/* Add Bundle Modal */}
      <Modal
        isOpen={showAddModal}
        onClose={() => {
          setShowAddModal(false);
          reset();
        }}
        title="Add data bundle"
      >
        <form onSubmit={handleSubmit(onSubmitAdd)} className="space-y-4">
          <div>
            <label className="block text-[13px] font-medium text-[#181A20] mb-1.5">
              Network
            </label>
            <select
              {...register("network")}
              className="w-full h-12 px-4 rounded-[14px] bg-[#F0F1FA] text-sm text-black focus:outline-none focus:bg-white focus:ring-1 focus:ring-black"
            >
              <option value="">Select network</option>
              {NETWORKS.map((network) => (
                <option key={network.value} value={network.value}>
                  {network.label}
                </option>
              ))}
            </select>
            {errors.network && (
              <p className="text-xs text-[#DC2626] mt-1">
                {errors.network.message}
              </p>
            )}
          </div>

          <Input
            label="Volume"
            placeholder="e.g., 1GB, 5GB, 10GB"
            error={errors.volume?.message}
            {...register("volume")}
          />

          <Input
            label="Hubnet cost (GHS)"
            type="number"
            step="0.01"
            placeholder="0.00"
            className="font-mono"
            error={errors.hubnetCost?.message}
            {...register("hubnetCost")}
          />

          <Input
            label="Agent base price (GHS)"
            type="number"
            step="0.01"
            placeholder="0.00"
            className="font-mono"
            error={errors.adminPrice?.message}
            {...register("adminPrice")}
          />

          <div className="flex gap-3 pt-2">
            <Button
              type="button"
              variant="secondary"
              className="flex-1"
              onClick={() => {
                setShowAddModal(false);
                reset();
              }}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              className="flex-1"
              isLoading={createMutation.isPending}
            >
              Create bundle
            </Button>
          </div>
        </form>
      </Modal>

      {/* Edit Bundle Modal */}
      <Modal
        isOpen={showEditModal}
        onClose={() => {
          setShowEditModal(false);
          setSelectedBundle(null);
          resetEdit();
        }}
        title="Edit bundle pricing"
      >
        {selectedBundle && (
          <form onSubmit={handleEditSubmit(onSubmitEdit)} className="space-y-4">
            <div className="p-4 rounded-[14px] bg-[#F0F1FA] flex items-center justify-between">
              <CarrierLogo network={selectedBundle.network} />
              <span className="font-display text-lg font-medium text-black">
                {selectedBundle.volume}
              </span>
            </div>

            <Input
              label="Hubnet cost (GHS)"
              type="number"
              step="0.01"
              className="font-mono"
              error={editErrors.hubnetCost?.message}
              {...registerEdit("hubnetCost")}
            />

            <Input
              label="Agent base price (GHS)"
              type="number"
              step="0.01"
              className="font-mono"
              error={editErrors.adminPrice?.message}
              {...registerEdit("adminPrice")}
            />

            <div className="flex gap-3 pt-2">
              <Button
                type="button"
                variant="secondary"
                className="flex-1"
                onClick={() => {
                  setShowEditModal(false);
                  setSelectedBundle(null);
                  resetEdit();
                }}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                className="flex-1"
                isLoading={updateMutation.isPending}
              >
                Save changes
              </Button>
            </div>
          </form>
        )}
      </Modal>

      {/* Delete Modal */}
      <Modal
        isOpen={showDeleteModal}
        onClose={() => {
          setShowDeleteModal(false);
          setSelectedBundle(null);
        }}
        title="Delete bundle"
        size="sm"
      >
        {selectedBundle && (
          <div className="space-y-5">
            <p className="text-sm text-[#686E7E] leading-relaxed">
              Delete{" "}
              <span className="font-medium text-black">
                {selectedBundle.network} {selectedBundle.volume}
              </span>
              ? This cannot be undone.
            </p>
            <div className="flex gap-3">
              <Button
                variant="secondary"
                className="flex-1"
                onClick={() => {
                  setShowDeleteModal(false);
                  setSelectedBundle(null);
                }}
              >
                Cancel
              </Button>
              <Button
                variant="danger"
                className="flex-1"
                onClick={() => deleteMutation.mutate(selectedBundle.id)}
                isLoading={deleteMutation.isPending}
              >
                Delete
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
