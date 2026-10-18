import api from "./axios";


// GET ALL PLANS
export async function getPlans() {

    const response = await api.get(
        "/plans"
    );

    return response.data.data;
}



// GET CURRENT SUBSCRIPTION
export async function getSubscription() {

    const response = await api.get(
        "/subscription"
    );

    return response.data;
}



// CREATE SUBSCRIPTION PAYMENT
export async function createSubscriptionPayment(planId) {

    const response = await api.post(
        "/subscription/checkout",
        {
            plan_id: planId,
        }
    );

    return response.data;
}