import {z} from 'zod';
export const deliverySettingsSchema=z.object({scheduleAlerts:z.boolean(),sessionReminders:z.boolean(),reminderHours:z.number().int().min(1).max(72),renewalReminders:z.boolean(),email:z.boolean(),sms:z.boolean(),timeZone:z.string().max(100).refine(value=>{try{new Intl.DateTimeFormat('en',{timeZone:value});return true}catch{return false}},'Choose a valid time zone.')});
export type DeliverySettings=z.infer<typeof deliverySettingsSchema>;
export const defaultDeliverySettings=():DeliverySettings=>({scheduleAlerts:false,sessionReminders:false,reminderHours:24,renewalReminders:false,email:false,sms:false,timeZone:'Africa/Tripoli'});
export const messageInputSchema=z.object({requestId:z.uuid(),sportId:z.string().min(1).max(200),teamId:z.string().max(200).optional(),athleteIds:z.array(z.string()).max(10000).optional(),subject:z.string().trim().min(1).max(200),body:z.string().trim().min(1).max(10000),channels:z.array(z.enum(['email','sms'])).max(2),sendAt:z.string().datetime({offset:true}).optional()});
export type MessageInput=z.infer<typeof messageInputSchema>;
export type DeliveryStatus='pending'|'processing'|'accepted'|'delivered'|'failed'|'blocked'|'unknown'|'cancelled';
export type MessageSummary={id:string;sportId:string;subject:string;body:string;sendAt:string;createdAt:string;kind:string;cancelledAt:string|null;recipients:number;readCount:number;deliveries:{id:string;channel:'email'|'sms';status:DeliveryStatus;error:string|null;attempts:number;recipientName:string}[]};
export type FamilyMessage={id:string;subject:string;body:string;sendAt:string;readAt:string|null;athleteIds:string[]};
