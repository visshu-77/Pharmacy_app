import { useEffect, useMemo, useState } from "react";
import { Calculator } from "lucide-react";

import Button from "../ui/Button";
import Card from "../ui/Card";
import { Input, Select } from "../ui/Field";
import Modal from "../ui/Modal";
import { useToast } from "../ui/Toast";
import { useBusiness } from "../../context/BusinessContext";
import { getProducts } from "../../services/productService";
import { calculateReverseGst } from "../../utils/reverseGst";

export default function SplitTotalModal({ open, onClose, onApply, taxEnabled }) {
    const toast = useToast();
    const { formatMoney } = useBusiness();
    const [products, setProducts] = useState([]);
    const [productsLoaded, setProductsLoaded] = useState(false);
    const [loadingProducts, setLoadingProducts] = useState(false);
    const [totalAmount, setTotalAmount] = useState("");
    const [portionAPercentage, setPortionAPercentage] = useState("70");
    const [portionBPercentage, setPortionBPercentage] = useState("30");
    const [productAId, setProductAId] = useState("");
    const [productBId, setProductBId] = useState("");
    const [gstA, setGstA] = useState("5");
    const [gstB, setGstB] = useState("18");

    useEffect(() => {
        if (!open || productsLoaded) return undefined;

        let active = true;
        setLoadingProducts(true);

        getProducts()
            .then((result) => {
                if (!active) return;
                setProducts(result.products || []);
                setProductsLoaded(true);
            })
            .catch((error) => {
                if (active) {
                    toast.error(error.response?.data?.message || "Could not load products");
                }
            })
            .finally(() => {
                if (active) setLoadingProducts(false);
            });

        return () => {
            active = false;
        };
    }, [open, productsLoaded, toast]);

    const preview = useMemo(() => {
        const total = Number(totalAmount);
        const shareA = Number(portionAPercentage);
        const shareB = Number(portionBPercentage);
        const rateA = Number(gstA);
        const rateB = Number(gstB);

        if (
            totalAmount.trim() === "" || !Number.isFinite(total) || total < 0 ||
            !Number.isFinite(shareA) || !Number.isFinite(shareB) ||
            !Number.isFinite(rateA) || !Number.isFinite(rateB) ||
            rateA < 0 || rateA > 100 || rateB < 0 || rateB > 100
        ) {
            return null;
        }

        const grossA = total * shareA / 100;
        const grossB = total * shareB / 100;

        return {
            portionA: { gross: grossA, ...calculateReverseGst(grossA, rateA) },
            portionB: { gross: grossB, ...calculateReverseGst(grossB, rateB) }
        };
    }, [totalAmount, portionAPercentage, portionBPercentage, gstA, gstB]);

    const shareA = Number(portionAPercentage);
    const shareB = Number(portionBPercentage);
    const sharesAreValid =
        portionAPercentage !== "" &&
        portionBPercentage !== "" &&
        Number.isFinite(shareA) &&
        Number.isFinite(shareB) &&
        shareA >= 0 &&
        shareB >= 0 &&
        shareA <= 100 &&
        shareB <= 100 &&
        Math.abs(shareA + shareB - 100) < 0.000001;
    const amountIsValid = totalAmount.trim() !== "" && Number(totalAmount) > 0;
    const productA = products.find((product) => product._id === productAId);
    const productB = products.find((product) => product._id === productBId);
    const bothProductsSelected = Boolean(productA && productB);
    const productsAreValid = bothProductsSelected &&
        productAId !== productBId &&
        Number(productA.stock) >= 1 &&
        Number(productB.stock) >= 1;
    const ratesAreValid = [gstA, gstB].every((rate) => {
        const value = Number(rate);
        return rate !== "" && Number.isFinite(value) && value >= 0 && value <= 100;
    });
    const canApply = Boolean(
        amountIsValid &&
        sharesAreValid &&
        ratesAreValid &&
        productsAreValid &&
        preview &&
        taxEnabled &&
        !loadingProducts
    );
    const productOptions = products.map((product) => ({
        value: product._id,
        label: `${product.productName} · ${product.stock} in stock`
    }));

    const updateShare = (portion, value) => {
        const otherValue = value === "" || !Number.isFinite(Number(value))
            ? ""
            : String(100 - Number(value));

        if (portion === "A") {
            setPortionAPercentage(value);
            setPortionBPercentage(otherValue);
        } else {
            setPortionBPercentage(value);
            setPortionAPercentage(otherValue);
        }
    };

    const handleApply = () => {
        if (!canApply) {
            if (!taxEnabled) {
                toast.warning("Enable GST in business settings before applying a split total");
            } else if (productAId && productAId === productBId) {
                toast.warning("Choose two different products for the split portions");
            } else if (!productsAreValid) {
                toast.warning("Choose two different in-stock products");
            } else if (!sharesAreValid) {
                toast.warning("Portion percentages must add up to 100%");
            } else if (!ratesAreValid) {
                toast.warning("GST rates must be between 0 and 100");
            } else {
                toast.warning("Enter a total billing amount greater than zero");
            }
            return;
        }

        onApply([
            {
                product: productA,
                price: preview.portionA.basePrice,
                taxRate: Number(gstA)
            },
            {
                product: productB,
                price: preview.portionB.basePrice,
                taxRate: Number(gstB)
            }
        ]);
        onClose();
    };

    const renderPreview = (portion, label, rate) => (
        <Card className="space-y-2" key={label}>
            <div className="flex items-center justify-between gap-3">
                <h3 className="font-semibold text-heading">{label}</h3>
                <span className="text-xs text-muted">GST {rate || 0}%</span>
            </div>
            {portion ? (
                <dl className="space-y-1.5 text-sm">
                    <div className="flex justify-between gap-3">
                        <dt className="text-muted">Gross Amount</dt>
                        <dd className="font-medium tabular">{formatMoney(portion.gross, { decimals: 2 })}</dd>
                    </div>
                    <div className="flex justify-between gap-3">
                        <dt className="text-muted">Calculated Base Price (Taxable)</dt>
                        <dd className="font-medium tabular">{formatMoney(portion.basePrice, { decimals: 2 })}</dd>
                    </div>
                    <div className="flex justify-between gap-3">
                        <dt className="text-muted">CGST / SGST</dt>
                        <dd className="text-right font-medium tabular">
                            {formatMoney(portion.cgst, { decimals: 2 })} / {formatMoney(portion.sgst, { decimals: 2 })}
                        </dd>
                    </div>
                    <div className="flex justify-between gap-3 border-t border-line pt-1.5">
                        <dt className="font-semibold text-heading">Final Subtotal</dt>
                        <dd className="font-bold text-heading tabular">{formatMoney(portion.subtotal, { decimals: 2 })}</dd>
                    </div>
                </dl>
            ) : (
                <p className="text-sm text-muted">Enter valid amount, percentage, and GST values to preview.</p>
            )}
        </Card>
    );

    return (
        <Modal
            open={open}
            onClose={onClose}
            title="Split Total / Reverse GST Calculator"
            subtitle="Split a GST-inclusive amount across two products"
            icon={Calculator}
            size="lg"
            footer={
                <>
                    <Button variant="ghost" onClick={onClose}>Cancel</Button>
                    <Button onClick={handleApply} disabled={!canApply}>Apply to Bill</Button>
                </>
            }
        >
            <div className="space-y-5">
                <Input
                    label="Total Billing Amount (GST Inclusive)"
                    type="number"
                    min="0.01"
                    step="0.01"
                    placeholder="e.g. 270000"
                    value={totalAmount}
                    onChange={(event) => setTotalAmount(event.target.value)}
                />

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Input
                        label="Portion A"
                        type="number"
                        min="0"
                        max="100"
                        step="0.01"
                        suffix="%"
                        value={portionAPercentage}
                        onChange={(event) => updateShare("A", event.target.value)}
                    />
                    <Input
                        label="Portion B"
                        type="number"
                        min="0"
                        max="100"
                        step="0.01"
                        suffix="%"
                        value={portionBPercentage}
                        onChange={(event) => updateShare("B", event.target.value)}
                    />
                </div>

                {!sharesAreValid && (
                    <p className="text-xs text-danger">Portion percentages must add up to 100%.</p>
                )}

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <section className="space-y-3 rounded-xl border border-line p-4">
                        <h3 className="font-semibold text-heading">Portion A</h3>
                        <Select
                            label="Product"
                            value={productAId}
                            onChange={(event) => setProductAId(event.target.value)}
                            options={productOptions}
                            placeholder={loadingProducts ? "Loading products…" : "Select product"}
                        />
                        <Input
                            label="GST %"
                            type="number"
                            min="0"
                            max="100"
                            step="0.01"
                            value={gstA}
                            onChange={(event) => setGstA(event.target.value)}
                        />
                    </section>
                    <section className="space-y-3 rounded-xl border border-line p-4">
                        <h3 className="font-semibold text-heading">Portion B</h3>
                        <Select
                            label="Product"
                            value={productBId}
                            onChange={(event) => setProductBId(event.target.value)}
                            options={productOptions}
                            placeholder={loadingProducts ? "Loading products…" : "Select product"}
                        />
                        <Input
                            label="GST %"
                            type="number"
                            min="0"
                            max="100"
                            step="0.01"
                            value={gstB}
                            onChange={(event) => setGstB(event.target.value)}
                        />
                    </section>
                </div>

                {productsLoaded && products.length === 0 && (
                    <p className="text-sm text-muted">No products available. Add products before applying a split.</p>
                )}
                {bothProductsSelected && productAId === productBId && (
                    <p className="text-sm text-danger">Choose two different products for the split portions.</p>
                )}
                {bothProductsSelected && (Number(productA.stock) < 1 || Number(productB.stock) < 1) && (
                    <p className="text-sm text-danger">Both products must have at least one unit in stock.</p>
                )}
                {!taxEnabled && (
                    <p className="text-sm text-warning">Enable GST in business settings to apply GST rates to this bill.</p>
                )}

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {renderPreview(preview?.portionA, "Portion A", gstA)}
                    {renderPreview(preview?.portionB, "Portion B", gstB)}
                </div>

                {preview && (
                    <div className="flex items-center justify-between rounded-xl bg-surface-muted px-4 py-3 text-sm">
                        <span className="font-semibold text-heading">Combined Final Subtotal</span>
                        <span className="font-bold text-heading tabular">
                            {formatMoney(preview.portionA.subtotal + preview.portionB.subtotal, { decimals: 2 })}
                        </span>
                    </div>
                )}
            </div>
        </Modal>
    );
}
