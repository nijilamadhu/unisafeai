"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, Package, Tag } from "lucide-react";
import { SkeletonCard } from "@/components/ui/Skeleton";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { api } from "@/lib/api";
import { formatDate } from "@/lib/utils";
import type { ProductDetail } from "@/types";

export default function ProductDetailPage() {
  const params = useParams<{ productId: string }>();
  const [product, setProduct] = useState<ProductDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .getProduct(params.productId)
      .then(setProduct)
      .catch((err) => setError(err instanceof Error ? err.message : "Product not found."))
      .finally(() => setLoading(false));
  }, [params.productId]);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="skeleton h-10 w-64" />
        <SkeletonCard lines={4} />
      </div>
    );
  }

  if (!product) {
    return (
      <div className="card p-8 text-center">
        <p className="text-sm font-medium text-rose-800">{error || "Product not found."}</p>
        <Link href="/dashboard" className="btn-secondary mt-4">
          Back to Dashboard
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in-up">
      <div className="card bg-gradient-to-br from-forest-50/80 via-white to-sage-50/60 p-5 sm:p-6">
        <div className="flex items-start gap-3.5">
          <Link
            href="/history"
            className="btn-secondary h-10 w-10 shrink-0 p-0"
            aria-label="Back to history"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          </Link>
          <div className="min-w-0">
            <p className="section-eyebrow">
              <Package className="h-3.5 w-3.5" aria-hidden="true" />
              Product Record
            </p>
            <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900">
              {product.name}
            </h1>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-600">
              {product.brand && (
                <span className="inline-flex items-center gap-1 rounded-full border border-surface-border bg-white px-2.5 py-0.5 font-medium">
                  <Tag className="h-3 w-3 text-forest-700" aria-hidden="true" />
                  {product.brand}
                </span>
              )}
              {product.barcode && (
                <span className="rounded-full border border-surface-border bg-white px-2.5 py-0.5 font-mono">
                  {product.barcode}
                </span>
              )}
              <span className="rounded-full border border-surface-border bg-white px-2.5 py-0.5">
                Updated {formatDate(product.updated_at)}
              </span>
            </div>
          </div>
        </div>
      </div>

      <section className="card overflow-hidden">
        <div className="border-b border-surface-border px-5 py-4">
          <h2 className="text-base font-bold text-slate-900">
            Previous Scans ({product.scans.length})
          </h2>
        </div>
        <div className="divide-y divide-surface-border">
          {product.scans.map((scan) => (
            <Link
              key={scan.id}
              href={`/scan/${scan.id}`}
              className="group flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 transition hover:bg-forest-50/40"
            >
              <div>
                <p className="text-sm font-bold text-slate-900 group-hover:text-forest-900">
                  {scan.product_name_hint || product.name}
                </p>
                <p className="text-xs text-slate-500">{formatDate(scan.created_at)}</p>
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge status={scan.status} size="xs" />
                <ArrowRight
                  className="h-4 w-4 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-forest-700"
                  aria-hidden="true"
                />
              </div>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
