import { OrgRole } from "../generated/enums";
import { IsNotEmpty, IsString, IsOptional } from "class-validator";


export class InviteMemberDto {
    @IsString()
    @IsNotEmpty()
    organizationId: string;
    @IsString()
    @IsNotEmpty()
    email: string;
    @IsString()
    @IsOptional()
    role?: OrgRole;
    @IsString()
    @IsNotEmpty()
    invitedBy: string;
}