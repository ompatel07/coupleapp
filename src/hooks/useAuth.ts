"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { authService } from "@/services/auth.service";
import { pairingService } from "@/services/pairing.service";
import { LoginRequest, SignupRequest } from "@/types/auth.types";
import { useAuthStore } from "@/store/auth.store";
import { toast } from "sonner";

// ─────────────────────────────────────────────────────────────
// useAuth — umbrella hook used by pair page and profile page
// ─────────────────────────────────────────────────────────────
export const useAuth = () => {
  const queryClient = useQueryClient();
  const { setUser, setCoupleId, setPartner, initialize } = useAuthStore();

  const loginMutation = useMutation({
    mutationFn: (data: LoginRequest) => authService.login(data),
    onSuccess: async () => {
      await initialize();
    },
  });

  const signupMutation = useMutation({
    mutationFn: (data: SignupRequest) => authService.signup(data),
    onSuccess: async () => {
      await initialize();
    },
  });

  const getMeQuery = useQuery({
    queryKey: ["auth", "me"],
    queryFn: authService.getMe,
    enabled: useAuthStore.getState().isAuthenticated,
  });



  const updateProfileMutation = useMutation({
    mutationFn: (data: { name?: string; avatar?: string; relationshipStartDate?: string }) =>
      authService.updateProfile(data),
    onSuccess: async () => {
      await initialize();
      queryClient.invalidateQueries({ queryKey: ["auth", "me"] });
      toast.success("Profile updated");
    },
  });

  return {
    loginMutation,
    signupMutation,
    getMeQuery,
    useUpdateProfile: () => updateProfileMutation,
  };
};

export const useGenerateInvite = () => {
  return useMutation({
    mutationFn: pairingService.generateInvite,
    onError: (error: Error) => {
      toast.error(error.message)
    }
  })
}

export const useAcceptInvite = () => {
  const { initialize } = useAuthStore()
  const router = useRouter()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (code: string) =>
      pairingService.acceptInvite(code),
    onSuccess: async (profile) => {
      // Re-initialize store with new coupleId
      await initialize()
      queryClient.invalidateQueries({ queryKey: ["auth", "me"] })
      toast.success('Connected! 💕')
      // Small delay for confetti to show
      setTimeout(() => router.push('/dashboard'), 2000)
    },
    onError: (error: Error) => {
      toast.error(error.message)
    }
  })
}

// ─────────────────────────────────────────────────────────────
// useLogin — standalone hook used by login/page.tsx
// Handles routing after successful login.
// ─────────────────────────────────────────────────────────────
export const useLogin = () => {
  const { initialize } = useAuthStore();
  const router = useRouter();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: authService.login,
    onSuccess: async () => {
      // Initialize store — fetches full profile + couple data
      await initialize();

      // Read fresh state after initialize()
      const { coupleId } = useAuthStore.getState();
      queryClient.invalidateQueries({ queryKey: ["auth", "me"] });

      if (coupleId) {
        router.push("/dashboard");
      } else {
        router.push("/pair");
      }
    },
    onError: (error: Error) => {
      toast.error(error.message || "Login failed. Check your credentials.");
    },
  });
};

// ─────────────────────────────────────────────────────────────
// useSignup — standalone hook used by signup/page.tsx
// Handles routing after successful signup.
// ─────────────────────────────────────────────────────────────
export const useSignup = () => {
  const { initialize } = useAuthStore();
  const router = useRouter();

  return useMutation({
    mutationFn: authService.signup,
    onSuccess: async () => {
      // Initialize store so profile + couple data is loaded
      await initialize();
      // New users never have a couple immediately — send to pair
      router.push("/pair");
    },
    onError: (error: Error) => {
      toast.error(error.message || "Signup failed. Please try again.");
    },
  });
};

// ─────────────────────────────────────────────────────────────
// Settings hooks
// ─────────────────────────────────────────────────────────────
export const useSettings = () => {
  return useQuery({
    queryKey: ["settings"],
    queryFn: authService.getUserSettings,
  });
};

export const useUpdateSettings = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: authService.updateSettings,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["settings"] });
    },
  });
};

// ─────────────────────────────────────────────────────────────
// Relationship score hook
// ─────────────────────────────────────────────────────────────
export const useRelationshipScore = () => {
  return useQuery({
    queryKey: ["relationship_score"],
    queryFn: authService.getRelationshipScore,
  });
};
