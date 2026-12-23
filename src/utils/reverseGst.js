const round2 = (value) => Math.round(value * 100) / 100;

export const calculateReverseGst = (grossAmount, rate) => {
    const basePrice = Number((grossAmount / (1 + rate / 100)).toFixed(2));
    const tax = round2(basePrice * rate / 100);
    const cgst = round2(tax / 2);
    const sgst = round2(tax - cgst);

    return {
        basePrice,
        cgst,
        sgst,
        subtotal: round2(basePrice + cgst + sgst)
    };
};
