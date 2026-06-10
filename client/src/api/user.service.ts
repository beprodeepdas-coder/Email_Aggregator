import { useMutation, useQuery } from "@tanstack/react-query";
import { api } from "api";
import { T_Api_Paginated, T_Api_Success_Res } from "./api.types";
import { storedTokens } from "utils/storedTokens";
import { T_User } from "types/user.dto";

function useLogin() {
  return useMutation({
    mutationKey: ["login"],
    mutationFn: async (body: { email: string; password: string }) => {
      const res = await api.post(`user/login`, body);
      const data = res.data as T_Api_Success_Res<{ accessToken: string; refreshToken: string }>;

      storedTokens.accessToken.setToken(data.result.accessToken);
      storedTokens.refreshToken.setToken(data.result.refreshToken);
    },
  });
}

function useRegister() {
  return useMutation({
    mutationKey: ["register"],
    mutationFn: async (body: { email: string; password: string }) => {
      return await api.post(`/user/register`, body);
    },
  });
}

function useGetPaginated({ page, limit }: { page: number; limit: number }) {
  return useQuery({
    queryKey: ["user", "paginated", page, limit],
    queryFn: async () => {
      try {
        const res = await api.get(`/user?page=${page}&limit=${limit}`);
        console.log("here", res.data);
        return res.data as T_Api_Success_Res<T_Api_Paginated<T_User>>;
      } catch (error) {
        console.log(error);
      }
    },
  });
}

export const userService = { useLogin, useRegister, useGetPaginated };
