package cn.cuc.edu.class11.controller;

import cn.cuc.edu.class11.common.Result;
import cn.cuc.edu.class11.service.UserRoleRelationshipService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/favorability")
@CrossOrigin
@RequiredArgsConstructor
public class FavorabilityController {
    
    private final UserRoleRelationshipService userRoleRelationshipService;
    
    @GetMapping("/get")
    public Result<Double> getFavorability(@RequestParam String userId, @RequestParam String roleName) {
        try {
            double affinity = userRoleRelationshipService.getAffinity(userId, roleName);
            return Result.success(affinity);
        } catch (Exception e) {
            return Result.error("获取好感度失败: " + e.getMessage());
        }
    }
}