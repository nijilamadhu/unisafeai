"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowLeft, Loader2 } from "lucide-react";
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
      <div className="flex items-center justify-center py-20 text-sm text-slate-600">
        <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" /> Loading product...
      </div>
    );
  }

  if (!product) {
    return (
      <div className="card p-6 text-center">
        <p className="text-sm text-rose-800">{error || "Product not found."}</p>
        <Link href="/dashboard" className="btn-secondary mt-4">
          Back to Dashboard
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Link href="/history" className="btn-secondary px-2.5 py-2" aria-label="Back to history">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{product.name}</h1>
          <p className="text-sm text-slate-600">
            {product.brand ? `${product.brand} • ` : ""}
            {product.barcode ? `Barcode ${product.barcode} • ` : ""}
            Updated {formatDate(product.updated_at)}
          </p>
        </div>
      </div>

      <section className="card p-5 sm:p-6">
        <h2 className="text-base font-semibold text-slate-900">Your Previous Scans</h2>
        <div className="mt-4 divide-y divide-surface-border">
          {product.scans.map((scan) => (
            <Link
              key={scan.id}
              href={`/scan/${scan.id}`}
              className="flex flex-wrap items-center justify-between gap-2 py-3 hover:bg-forest-50/40 rounded-lg px-2 -mx-2"
            >
              <div>
                <p className="text-sm font-medium text-slate-900">
                  {scan.product_name_hint || product.name}
                </p>
                <p className="text-xs text-slate-500">{formatDate(scan.created_at)}</p>
              </div>
              <StatusBadge status={scan.status} />
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
