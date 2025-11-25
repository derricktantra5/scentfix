const axios = require('axios');

class MidtransService {
    constructor() {
        this.serverKey = process.env.MIDTRANS_SERVER_KEY;
        this.clientKey = process.env.MIDTRANS_CLIENT_KEY;
        this.isProduction = process.env.MIDTRANS_IS_PRODUCTION === 'true';

        // Snap API URL
        this.snapUrl = this.isProduction
            ? 'https://app.midtrans.com/snap/v1/transactions'
            : 'https://app.sandbox.midtrans.com/snap/v1/transactions';
    }

    async createTransaction(order, customer) {
        try {
            const auth = Buffer.from(this.serverKey + ':').toString('base64');

            const payload = {
                transaction_details: {
                    order_id: order.orderNumber,
                    gross_amount: order.totalAmount
                },
                customer_details: {
                    first_name: customer.name.split(' ')[0],
                    last_name: customer.name.split(' ').slice(1).join(' ') || '-',
                    email: customer.email,
                    phone: customer.phone
                },
                item_details: order.items.map(item => ({
                    id: item.productId,
                    price: item.price,
                    quantity: item.quantity,
                    name: item.name
                })),
                callbacks: {
                    finish: `${process.env.NEXT_URL}/orders/${order.id}`,
                    error: `${process.env.NEXT_URL}/checkout?error=payment_failed`,
                    pending: `${process.env.NEXT_URL}/orders/${order.id}`
                }
            };

            const response = await axios.post(this.snapUrl, payload, {
                headers: {
                    'Accept': 'application/json',
                    'Content-Type': 'application/json',
                    'Authorization': `Basic ${auth}`
                }
            });

            return {
                token: response.data.token,
                redirectUrl: response.data.redirect_url
            };
        } catch (error) {
            console.error('Midtrans error:', error.response?.data || error.message);
            throw new Error('Failed to create payment transaction');
        }
    }

    verifySignature(orderId, statusCode, grossAmount, serverKey) {
        const crypto = require('crypto');
        const signatureKey = orderId + statusCode + grossAmount + serverKey;
        return crypto.createHash('sha512').update(signatureKey).digest('hex');
    }
}

module.exports = new MidtransService();
