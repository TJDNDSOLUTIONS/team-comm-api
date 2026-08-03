import { OrgRole } from "../generated/enums";
import { IsNotEmpty, IsString } from "class-validator";


export class InviteMemberDto {
    @IsString()
    @IsNotEmpty()
    organizationId: string;
    @IsString()
    @IsNotEmpty()
    email: string;
    @IsString()
    @IsNotEmpty()
    role: OrgRole;
    @IsString()
    @IsNotEmpty()
    invitedBy: string;
}