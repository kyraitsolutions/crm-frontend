import { ApiService } from "@/services";
import type { ApiResponse } from "@/types";
import type { TContactProfile, TCreateContact } from "../types/contact.type";

export class ContactService extends ApiService {
    async createContact(payload: TCreateContact): Promise<ApiResponse<any>> {
        return await this.post(`/contacts/create`, payload);
    }

    async updateContact(payload: TCreateContact & { contactId: string }): Promise<ApiResponse<any>> {
        return await this.put(`/contacts/update`, payload);
    }


    async getContacts(payload: any,): Promise<ApiResponse<any>> {
        return await this.post(`/contacts`,payload);
    }
    
    /** Contact details page: the contact, emails, groups, address health and history. */
    async profile(accountId: string, contactId: string): Promise<ApiResponse<TContactProfile>> {
        return await this.get(`/contacts/${accountId}/${contactId}/profile`);
    }

    async getContact(accountId: string,subscriberId:string): Promise<ApiResponse<any>> {
        return await this.get(`/account/${accountId}/email/subscriber/${subscriberId}`);
    }

    async deleteContact(accountId:string,subscriberId: string): Promise<ApiResponse<any>> {
        return await this.delete(`/account/${accountId}/email/subscriber/${subscriberId}`);
    }
}

export const contactService=new ContactService();